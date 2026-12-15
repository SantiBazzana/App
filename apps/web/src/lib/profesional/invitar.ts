import {
  mailInvitacionProfesional,
  pedidoInvitacionSchema,
  resumenDeAcceso,
  urlDeInvitacion,
  type Database,
  type EnviadorDeMails,
  type PedidoInvitacion,
  type SeccionProfesional,
} from "@app/shared";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  error,
  intentar,
  marcaDeMail,
  sinError,
  type Respuesta,
  type Supabase,
} from "@/lib/invitaciones/nucleo";

/**
 * Invitar a un profesional (C-33, design D2 y D13). La invitación la crea la base con la sesión del socio
 * (ella decide si puede); el servidor, con la service role, solo crea la identidad mínima del profesional
 * (sin contraseña, email confirmado) y manda el mail. `supabase` es el cliente de servicio.
 */

export interface BaseDelProfesional {
  supabase: Supabase;
  /** Cliente con la sesión de quien actúa; las RPC del socio corren con su identidad. */
  comoUsuario(jwt: string): SupabaseClient<Database>;
  enviador(): { ok: true; valor: EnviadorDeMails } | { ok: false; error: string };
  sitioUrl: string;
}

export interface InvitacionEnviada {
  id: string;
  email: string;
  venceEn: string;
  /** `false`: la invitación quedó creada pero el mail no salió; se puede reenviar. */
  enviada: boolean;
}

interface RespuestaRpc {
  id: string;
  token: string;
  venceEn: string;
  email: string;
}

function enviadorListo(base: BaseDelProfesional): EnviadorDeMails {
  const r = base.enviador();
  if (!r.ok) throw error(r.error);
  if (!base.sitioUrl) throw error("MAILS_SIN_CONFIGURAR");
  return r.valor;
}

/** Crea la cuenta de Auth del profesional si no existe. Un email ya registrado no es un error. */
async function asegurarIdentidad(supabase: Supabase, email: string): Promise<void> {
  const { error: fallo } = await supabase.auth.admin.createUser({
    email,
    email_confirm: true,
    app_metadata: { creado_por_invitacion: true },
  });
  if (!fallo) return;
  if (fallo.code === "email_exists") return;
  throw error("DESCONOCIDO", fallo.message);
}

async function datosParaElMail(base: BaseDelProfesional, jwt: string, gimnasioId: string) {
  const usuario = base.comoUsuario(jwt);
  const { data: auth } = await usuario.auth.getUser(jwt);
  const socioId = auth.user?.id;
  if (!socioId) throw error("SIN_SESION");
  const { data: perfil } = await base.supabase
    .from("perfil_cadena")
    .select("nombre")
    .eq("usuario_id", socioId)
    .eq("gimnasio_id", gimnasioId)
    .maybeSingle();
  return {
    nombreSocio: perfil?.nombre ?? "Un socio",
    marca: await marcaDeMail(base.supabase, gimnasioId),
  };
}

async function enviar(
  base: BaseDelProfesional,
  jwt: string,
  enviador: EnviadorDeMails,
  d: {
    gimnasioId: string;
    invitacion: RespuestaRpc;
    secciones: readonly SeccionProfesional[];
    historialDesde: string;
    puedeEditarMetas: boolean;
    dias: number;
  },
): Promise<InvitacionEnviada> {
  const { nombreSocio, marca } = await datosParaElMail(base, jwt, d.gimnasioId);
  const resumen = resumenDeAcceso({
    secciones: d.secciones,
    puedeEditarMetas: d.puedeEditarMetas,
    historialDesde: d.historialDesde,
  });
  const contenido = mailInvitacionProfesional({
    marca,
    nombreSocio,
    ve: resumen.ve,
    puede: resumen.puede,
    dias: d.dias,
    url: urlDeInvitacion(base.sitioUrl, d.invitacion.token),
    venceEn: new Date(d.invitacion.venceEn),
  });
  const [resultado] = await enviador.enviar([{ ...contenido, para: d.invitacion.email }]);
  const salio = resultado?.ok === true;
  if (salio)
    sinError(
      await base.comoUsuario(jwt).rpc("marcar_invitacion_enviada", { p_id: d.invitacion.id }),
    );
  return {
    id: d.invitacion.id,
    email: d.invitacion.email,
    venceEn: d.invitacion.venceEn,
    enviada: salio,
  };
}

export async function invitar(
  base: BaseDelProfesional,
  jwt: string,
  pedido: PedidoInvitacion & { gimnasioId: string },
): Promise<Respuesta<InvitacionEnviada>> {
  return intentar(async () => {
    // Antes de crear nada: sin mails no hay invitación que valga.
    const enviador = enviadorListo(base);
    // El menor lo decide la base; acá solo la forma.
    const hoy = new Date().toISOString().slice(0, 10);
    const { gimnasioId, ...resto } = pedido;
    const datos = pedidoInvitacionSchema(hoy, false).safeParse(resto);
    if (!datos.success) throw error("DATOS_INVALIDOS");
    const p = datos.data;

    const invitacion = sinError(
      await base.comoUsuario(jwt).rpc("invitar_profesional", {
        p_gimnasio: gimnasioId,
        p_email: p.email,
        p_secciones: p.secciones,
        p_historial_desde: p.historialDesde,
        p_puede_editar_metas: p.puedeEditarMetas,
        p_dias: p.dias,
      }),
    ) as unknown as RespuestaRpc;

    await asegurarIdentidad(base.supabase, invitacion.email);
    return enviar(base, jwt, enviador, { gimnasioId, invitacion, ...p });
  });
}

export async function reenviar(
  base: BaseDelProfesional,
  jwt: string,
  invitacionId: string,
): Promise<Respuesta<InvitacionEnviada>> {
  return intentar(async () => {
    const enviador = enviadorListo(base);
    const usuario = base.comoUsuario(jwt);
    const invitacion = sinError(
      await usuario.rpc("reenviar_invitacion_profesional", { p_id: invitacionId }),
    ) as unknown as RespuestaRpc;
    // Los datos del acceso: la fila es del socio (RLS) y no trae el hash.
    const { data: fila } = await usuario
      .from("invitacion_profesional")
      .select("gimnasio_id, secciones, historial_desde, puede_editar_metas, dias")
      .eq("id", invitacionId)
      .maybeSingle();
    if (!fila) throw error("INVITACION_INEXISTENTE");
    await asegurarIdentidad(base.supabase, invitacion.email);
    return enviar(base, jwt, enviador, {
      gimnasioId: fila.gimnasio_id,
      invitacion,
      secciones: fila.secciones as SeccionProfesional[],
      historialDesde: fila.historial_desde,
      puedeEditarMetas: fila.puede_editar_metas,
      dias: fila.dias,
    });
  });
}

export const clienteDeUsuario = (url: string, clave: string) => (jwt: string) =>
  createClient<Database>(url, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${jwt}` } },
  });
