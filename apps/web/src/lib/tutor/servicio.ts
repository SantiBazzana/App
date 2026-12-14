import { createHash, randomBytes } from "node:crypto";
import {
  mailPedidoTutor,
  mailTutorAutorizado,
  TEXTO_AUTORIZACION_TUTOR,
  type EnviadorDeMails,
  type MarcaDeMail,
  type Mail,
} from "@app/shared";
import { error, intentar, marcaDeMail, sinError, type Respuesta, type Supabase } from "@/lib/invitaciones/nucleo";

/**
 * Autorización del tutor de un menor (C-52, design D1 y D4): el pedido por email y lo que hace el tutor
 * desde el enlace. El token se genera acá y la base guarda solo su SHA-256. `supabase` es el cliente de
 * servidor: las RPC de este archivo están cerradas para cualquier usuario, incluido el menor.
 */

export interface BaseDelTutor {
  supabase: Supabase;
  enviador(): { ok: true; valor: EnviadorDeMails } | { ok: false; error: string };
  sitioUrl: string;
}

const hashDe = (token: string) => createHash("sha256").update(token).digest("hex");
const nuevoToken = () => randomBytes(32).toString("base64url");

/** La forma de un token nuestro; lo demás no llega a la base. */
const esToken = (token: string) => /^[\w-]{20,100}$/.test(token);

function enviadorListo(base: BaseDelTutor): EnviadorDeMails {
  const r = base.enviador();
  if (!r.ok) throw error(r.error);
  if (!base.sitioUrl) throw error("MAILS_SIN_CONFIGURAR");
  return r.valor;
}

async function mandar(enviador: EnviadorDeMails, mail: Mail): Promise<boolean> {
  const [resultado] = await enviador.enviar([mail]);
  return resultado?.ok === true;
}

export async function pedirPorEmail(
  base: BaseDelTutor,
  datos: { usuarioId: string; gimnasioId: string; email: string },
): Promise<Respuesta<{ venceEn: string }>> {
  return intentar(async () => {
    // Antes de crear el pedido: sin mails no hay enlace que valga ni envío que contar.
    const enviador = enviadorListo(base);
    const token = nuevoToken();
    const pedido = sinError(
      await base.supabase.rpc("pedir_autorizacion_tutor_email", {
        p_usuario: datos.usuarioId,
        p_gimnasio: datos.gimnasioId,
        p_email: datos.email,
        p_token_hash: hashDe(token),
      }),
    ) as { nombre: string; venceEn: string };

    let salio = false;
    try {
      const contenido = mailPedidoTutor({
        marca: await marcaDeMail(base.supabase, datos.gimnasioId),
        nombre: pedido.nombre,
        url: `${base.sitioUrl}/autorizar/${token}`,
      });
      salio = await mandar(enviador, { ...contenido, para: datos.email });
    } finally {
      if (!salio) await base.supabase.rpc("anular_pedido_tutor", { p_token_hash: hashDe(token) });
    }
    if (!salio) throw error("MAIL_RECHAZADO");
    return { venceEn: pedido.venceEn };
  });
}

export interface PedidoVisto {
  nombre: string;
  inicial: string;
  marca: MarcaDeMail;
}

/** Lo que ve el tutor al abrir el enlace; `null` si no sirve (no dice por qué). Abrirlo no lo gasta. */
export async function verPedido(base: BaseDelTutor, token: string): Promise<PedidoVisto | null> {
  if (!esToken(token)) return null;
  const [p] = sinError(await base.supabase.rpc("ver_pedido_tutor", { p_token_hash: hashDe(token) }));
  if (!p) return null;
  return { nombre: p.nombre, inicial: p.inicial_apellido, marca: await marcaDeMail(base.supabase, p.gimnasio_id) };
}

export type RespuestaDelTutor =
  | { resultado: "ENLACE_INVALIDO" | "RECHAZADO" | "FALTA_DECLARACION" | "DATOS_INVALIDOS" }
  | { resultado: "AUTORIZADO"; nombre: string; mailEnviado: boolean; urlRevocar: string | null };

export async function responderPedido(
  base: BaseDelTutor,
  token: string,
  datos: { autoriza: boolean; nombre: string; vinculo: string; declara: boolean; ip: string | null; userAgent: string | null },
): Promise<RespuestaDelTutor> {
  if (!esToken(token)) return { resultado: "ENLACE_INVALIDO" };
  const revocacion = nuevoToken();
  const r = sinError(
    await base.supabase.rpc("responder_pedido_tutor", {
      p_token_hash: hashDe(token),
      p_autoriza: datos.autoriza,
      p_nombre: datos.nombre,
      p_vinculo: datos.vinculo,
      p_declara: datos.declara,
      p_version: TEXTO_AUTORIZACION_TUTOR.version,
      p_revocacion_hash: hashDe(revocacion),
      // La función acepta nulos; los tipos generados no lo saben.
      p_ip: datos.ip as string,
      p_user_agent: datos.userAgent as string,
    }),
  ) as { resultado: RespuestaDelTutor["resultado"]; nombre?: string; gimnasioId?: string; email?: string };

  if (r.resultado !== "AUTORIZADO") return { resultado: r.resultado };
  const nombre = r.nombre ?? "";
  const urlRevocar = `${base.sitioUrl}/autorizar/revocar/${revocacion}`;
  const mailEnviado = await confirmar(base, { gimnasioId: r.gimnasioId ?? "", nombre, para: r.email ?? "", urlRevocar });
  // Si el mail no salió, el enlace para revocar se muestra en la página: es el único lugar donde queda.
  return { resultado: "AUTORIZADO", nombre, mailEnviado, urlRevocar: mailEnviado ? null : urlRevocar };
}

/** La autorización ya quedó registrada: un mail que falla no la deshace ni rompe la página. */
async function confirmar(base: BaseDelTutor, d: { gimnasioId: string; nombre: string; para: string; urlRevocar: string }): Promise<boolean> {
  const r = await intentar(async () => {
    const enviador = enviadorListo(base);
    const marca = await marcaDeMail(base.supabase, d.gimnasioId);
    return mandar(enviador, { ...mailTutorAutorizado({ marca, nombre: d.nombre, urlRevocar: d.urlRevocar }), para: d.para });
  });
  return r.ok && r.valor;
}

export async function verAutorizacion(base: BaseDelTutor, token: string): Promise<{ nombre: string; marca: MarcaDeMail } | null> {
  if (!esToken(token)) return null;
  const [a] = sinError(await base.supabase.rpc("ver_autorizacion_tutor", { p_revocacion_hash: hashDe(token) }));
  if (!a) return null;
  return { nombre: a.nombre, marca: await marcaDeMail(base.supabase, a.gimnasio_id) };
}

export async function revocarPorTutor(base: BaseDelTutor, token: string): Promise<boolean> {
  if (!esToken(token)) return false;
  return sinError(await base.supabase.rpc("revocar_por_tutor", { p_revocacion_hash: hashDe(token) })) === true;
}
