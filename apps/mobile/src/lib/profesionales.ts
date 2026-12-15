import { misProfesionalesSchema, type MisProfesionales, type PedidoInvitacion } from "@app/shared";
import { t } from "@/i18n/t";
import { SITIO } from "@/lib/sitio";
import { supabase } from "@/lib/supabase";

/**
 * Profesionales invitados (C-33). Las reglas (consentimientos, menores, máximo, plazos) las decide la base;
 * el mail y la identidad del profesional los hace el sitio (design D13): la app nunca ve el token.
 */

const ERRORES = [
  "SIN_CONSENTIMIENTO",
  "SECCIONES_INVALIDAS",
  "DURACION_INVALIDA",
  "HISTORIAL_INVALIDO",
  "EMAIL_INVALIDO",
  "EMAIL_PROPIO",
  "INVITACION_PENDIENTE",
  "DEMASIADOS_PROFESIONALES",
  "PROFESIONAL_YA_TIENE_ACCESO",
  "REQUIERE_AUTORIZACION_TUTOR",
  "FALTA_FECHA_NACIMIENTO",
  "CADENA_SUSPENDIDA",
  "MAIL_RECHAZADO",
  "MAILS_SIN_CONFIGURAR",
] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: unknown): v is ErrorConocido => (ERRORES as readonly unknown[]).includes(v);

export const mensajeDeProfesional = (codigo: unknown): string =>
  esConocido(codigo) ? t(`profesionales.errores.${codigo}`) : t("profesionales.errores.generico");

/** Los errores de la base traen código; sin código, el pedido no llegó. */
const deBase = (error: { code?: string; message: string }) =>
  error.code ? mensajeDeProfesional(error.message) : t("profesionales.sinConexion");

export type Resultado<T = undefined> =
  (T extends undefined ? { ok: true } : { ok: true; valor: T }) | { ok: false; mensaje: string };

export async function listarProfesionales(
  gimnasioId: string,
): Promise<Resultado<MisProfesionales>> {
  const { data, error } = await supabase.rpc("mis_profesionales", { p_gimnasio: gimnasioId });
  if (error) return { ok: false, mensaje: deBase(error) };
  const parsed = misProfesionalesSchema.safeParse(data);
  return parsed.success
    ? { ok: true, valor: parsed.data }
    : { ok: false, mensaje: t("profesionales.errores.generico") };
}

export interface InvitacionEnviada {
  id: string;
  email: string;
  enviada: boolean;
}

async function llamarAlSitio(
  cuerpo: Record<string, unknown>,
): Promise<Resultado<InvitacionEnviada>> {
  const jwt = (await supabase.auth.getSession()).data.session?.access_token;
  if (!jwt || !SITIO) return { ok: false, mensaje: t("profesionales.errores.generico") };
  try {
    const r = await fetch(`${SITIO}/api/profesional/invitar`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${jwt}` },
      body: JSON.stringify(cuerpo),
    });
    const datos = (await r.json().catch(() => null)) as {
      error?: unknown;
      id?: string;
      email?: string;
      enviada?: boolean;
    } | null;
    if (r.ok && datos?.id)
      return {
        ok: true,
        valor: { id: datos.id, email: datos.email ?? "", enviada: datos.enviada === true },
      };
    return { ok: false, mensaje: mensajeDeProfesional(datos?.error) };
  } catch {
    return { ok: false, mensaje: t("profesionales.sinConexion") };
  }
}

export const invitarProfesional = (gimnasioId: string, pedido: PedidoInvitacion) =>
  llamarAlSitio({ accion: "invitar", gimnasioId, ...pedido });
export const reenviarInvitacion = (invitacionId: string) =>
  llamarAlSitio({ accion: "reenviar", invitacionId });

async function rpc(
  funcion: "cancelar_invitacion_profesional" | "revocar_acceso_profesional",
  id: string,
): Promise<Resultado> {
  const { error } = await supabase.rpc(funcion, { p_id: id });
  return error ? { ok: false, mensaje: deBase(error) } : { ok: true };
}

export const cancelarInvitacion = (id: string) => rpc("cancelar_invitacion_profesional", id);
export const revocarAcceso = (id: string) => rpc("revocar_acceso_profesional", id);

export async function renovarAcceso(id: string, dias: number): Promise<Resultado> {
  const { error } = await supabase.rpc("renovar_acceso_profesional", { p_id: id, p_dias: dias });
  return error ? { ok: false, mensaje: deBase(error) } : { ok: true };
}

export async function actualizarAcceso(
  id: string,
  secciones: string[],
  puedeEditarMetas: boolean,
): Promise<Resultado> {
  const { error } = await supabase.rpc("actualizar_acceso_profesional", {
    p_id: id,
    p_secciones: secciones,
    p_puede_editar_metas: puedeEditarMetas,
  });
  return error ? { ok: false, mensaje: deBase(error) } : { ok: true };
}

/** ¿Hay un profesional con acceso vigente que habilitó «bajar grasa» para este menor? (RN-NU-08) */
export async function deficitMenorHabilitado(gimnasioId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("deficit_menor_habilitado", { p_gimnasio: gimnasioId });
  if (error) throw error;
  return data === true;
}
