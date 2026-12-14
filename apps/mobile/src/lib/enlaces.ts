import { urlDeEnlace, type PedidoEnlace, type SeccionEnlace } from "@app/shared";
import { t } from "@/i18n/t";
import { SITIO } from "@/lib/sitio";
import { supabase } from "@/lib/supabase";

/**
 * Enlaces de solo lectura del socio (C-31). Las reglas (consentimiento, edad, máximo, plazos) las
 * decide la base; acá solo se traducen sus respuestas. El token no se guarda en el teléfono.
 */

export interface Enlace {
  id: string;
  desde: string;
  hasta: string;
  secciones: SeccionEnlace[];
  venceEn: string;
  revocadoEn: string | null;
  accesos: number;
  ultimoAccesoEn: string | null;
}

const COLUMNAS = "id, desde, hasta, secciones, vence_en, revocado_en, accesos, ultimo_acceso_en";

const ERRORES = [
  "DEMASIADOS_ENLACES",
  "SIN_CONSENTIMIENTO",
  "REQUIERE_AUTORIZACION_TUTOR",
  "FALTA_FECHA_NACIMIENTO",
  "CADENA_SUSPENDIDA",
  "NO_ES_MIEMBRO",
  "RANGO_INVALIDO",
] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: unknown): v is ErrorConocido => (ERRORES as readonly unknown[]).includes(v);

/** Los errores de la base traen código; sin código, el pedido no llegó. */
function mensajeDeError(error: { code?: string; message: string }): string {
  if (!error.code) return t("compartir.sinConexion");
  return esConocido(error.message) ? t(`compartir.errores.${error.message}`) : t("compartir.errores.generico");
}

export type ResultadoLista = { ok: true; enlaces: Enlace[] } | { ok: false; mensaje: string };

export async function listarEnlaces(gimnasioId: string): Promise<ResultadoLista> {
  const { data, error } = await supabase
    .from("enlace_compartido")
    .select(COLUMNAS)
    .eq("gimnasio_id", gimnasioId)
    .order("creado_en", { ascending: false });
  if (error) return { ok: false, mensaje: mensajeDeError(error) };
  return {
    ok: true,
    enlaces: (data ?? []).map((f) => ({
      id: f.id,
      desde: f.desde,
      hasta: f.hasta,
      secciones: f.secciones as SeccionEnlace[],
      venceEn: f.vence_en,
      revocadoEn: f.revocado_en,
      accesos: f.accesos,
      ultimoAccesoEn: f.ultimo_acceso_en,
    })),
  };
}

export type ResultadoCrear = { ok: true; url: string; venceEn: string } | { ok: false; mensaje: string };

export async function crearEnlace(gimnasioId: string, pedido: PedidoEnlace): Promise<ResultadoCrear> {
  if (!SITIO) return { ok: false, mensaje: t("compartir.errores.generico") };
  const { data, error } = await supabase.rpc("crear_enlace_compartido", {
    p_gimnasio: gimnasioId,
    p_desde: pedido.desde,
    p_hasta: pedido.hasta,
    p_secciones: pedido.secciones,
    p_dias: pedido.dias,
  });
  if (error) return { ok: false, mensaje: mensajeDeError(error) };
  const creado = data as { token?: string; venceEn?: string } | null;
  if (!creado?.token || !creado.venceEn) return { ok: false, mensaje: t("compartir.errores.generico") };
  return { ok: true, url: urlDeEnlace(SITIO, creado.token), venceEn: creado.venceEn };
}

export async function revocarEnlace(id: string): Promise<{ ok: true } | { ok: false; mensaje: string }> {
  const { error } = await supabase.rpc("revocar_enlace_compartido", { p_id: id });
  return error ? { ok: false, mensaje: mensajeDeError(error) } : { ok: true };
}
