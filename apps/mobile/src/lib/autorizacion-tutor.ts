import { pedidoTutorSchema } from "@app/shared";
import { t } from "@/i18n/t";
import { supabase } from "@/lib/supabase";

/**
 * Autorización del tutor desde la app del socio menor (C-52). El pedido por email lo manda el sitio
 * (design D1): la app nunca conoce el token del enlace. El estado y el código de recepción salen de la base.
 */

const SITIO = (process.env.EXPO_PUBLIC_SITIO_URL ?? (__DEV__ ? "http://localhost:3000" : "")).replace(/\/+$/, "");

export type EstadoDelPedido = "sin_pedido" | "pendiente" | "vencida" | "rechazada" | "autorizada";

export interface Pedido {
  estado: EstadoDelPedido;
  emailEnmascarado: string | null;
  venceEn: string | null;
  enviosRestantes: number;
}

export async function cargarPedido(gimnasioId: string): Promise<Pedido | null> {
  const { data, error } = await supabase.rpc("mi_autorizacion_tutor", { p_gimnasio: gimnasioId });
  const fila = data?.[0];
  if (error || !fila) return null;
  return {
    estado: fila.estado as EstadoDelPedido,
    emailEnmascarado: fila.email_enmascarado,
    venceEn: fila.vence_en,
    enviosRestantes: fila.envios_restantes,
  };
}

const ERRORES = ["EMAIL_PROPIO", "EMAIL_INVALIDO", "DEMASIADOS_ENVIOS", "YA_AUTORIZADO", "NO_ES_MENOR", "CADENA_SUSPENDIDA", "MAIL_RECHAZADO"] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: unknown): v is ErrorConocido => (ERRORES as readonly unknown[]).includes(v);

export type ResultadoTutor = { ok: true } | { ok: false; mensaje: string };

const fallo = (codigo: unknown): ResultadoTutor => ({
  ok: false,
  mensaje: esConocido(codigo) ? t(`erroresTutor.${codigo}`) : t("erroresTutor.generico"),
});

export async function pedirPorEmail(gimnasioId: string, email: string): Promise<ResultadoTutor> {
  const datos = pedidoTutorSchema.shape.email.safeParse(email);
  if (!datos.success) return fallo("EMAIL_INVALIDO");
  const jwt = (await supabase.auth.getSession()).data.session?.access_token;
  if (!jwt || !SITIO) return fallo(null);
  try {
    const r = await fetch(`${SITIO}/api/tutor/pedido`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ gimnasioId, email: datos.data }),
    });
    if (r.ok) return { ok: true };
    const cuerpo = (await r.json().catch(() => null)) as { error?: unknown } | null;
    return fallo(cuerpo?.error);
  } catch {
    return { ok: false, mensaje: t("erroresTutor.SIN_CONEXION") };
  }
}

export async function pedirCodigo(gimnasioId: string): Promise<{ codigo: string; venceEn: string } | null> {
  const { data, error } = await supabase.rpc("pedir_codigo_tutor", { p_gimnasio: gimnasioId });
  const fila = data?.[0];
  return error || !fila ? null : { codigo: fila.codigo, venceEn: fila.vence_en };
}

/** La fecha se carga una sola vez (design D2): la base rechaza cualquier cambio posterior. */
export async function guardarFechaNacimiento(usuarioId: string, gimnasioId: string, fecha: string): Promise<ResultadoTutor> {
  const { error } = await supabase
    .from("perfil_cadena")
    .update({ fecha_nacimiento: fecha })
    .eq("usuario_id", usuarioId)
    .eq("gimnasio_id", gimnasioId);
  return error ? { ok: false, mensaje: t("erroresTutor.FECHA") } : { ok: true };
}
