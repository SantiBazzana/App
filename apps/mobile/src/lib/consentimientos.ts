import { calcularEdad, MAYORIA_DE_EDAD, versionVigente, type TipoConsentimiento } from "@app/shared";
import type { EstadoLegal } from "@/estado/reglas-cadena-de-la-app";
import { t } from "@/i18n/t";
import { supabase } from "@/lib/supabase";

/**
 * Consentimientos (C-06). La validación vive en la base (RPC otorgar_consentimiento y
 * retirar_consentimiento, design D2); acá se leen los vigentes y se interpretan los errores.
 */
export type TipoOtorgable = Exclude<TipoConsentimiento, "autorizacion_tutor">;

export interface ConsentimientoVigente {
  tipo: TipoConsentimiento;
  version: string;
  otorgadoEn: string;
}

export interface DatosEdad {
  fechaNacimiento: string | null;
  tutorAutorizadoEn: string | null;
}

/** Al día si hay términos y privacidad vigentes con la versión actual del texto. */
export function estadoLegal(vigentes: readonly ConsentimientoVigente[]): Exclude<EstadoLegal, "cargando"> {
  const aceptado = (tipo: "terminos" | "privacidad") =>
    vigentes.some((c) => c.tipo === tipo && c.version === versionVigente(tipo));
  return aceptado("terminos") && aceptado("privacidad") ? "al-dia" : "pendiente";
}

/** RN-AU-04: menor de 18 sin autorización del tutor. Sin fecha, `faltaFechaNacimiento` la pide antes (C-52). */
export function nutricionBloqueada({ fechaNacimiento, tutorAutorizadoEn }: DatosEdad, hoy: string): boolean {
  if (!fechaNacimiento || tutorAutorizadoEn) return false;
  return calcularEdad(fechaNacimiento, hoy) < MAYORIA_DE_EDAD;
}

const ERRORES = ["REQUIERE_AUTORIZACION_TUTOR", "FALTA_FECHA_NACIMIENTO", "CADENA_SUSPENDIDA", "NO_ES_MIEMBRO"] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: string): v is ErrorConocido => (ERRORES as readonly string[]).includes(v);

export function mensajeDeConsentimiento(codigo: string): string {
  return esConocido(codigo) ? t(`erroresConsentimiento.${codigo}`) : t("erroresConsentimiento.generico");
}

export async function cargarConsentimientos(
  usuarioId: string,
  gimnasioId: string,
): Promise<{ vigentes: ConsentimientoVigente[]; edad: DatosEdad } | null> {
  const [consentimientos, perfil] = await Promise.all([
    supabase
      .from("consentimiento")
      .select("tipo, version_texto, otorgado_en")
      .eq("usuario_id", usuarioId)
      .eq("gimnasio_id", gimnasioId)
      .is("retirado_en", null),
    supabase
      .from("perfil_cadena")
      .select("fecha_nacimiento, tutor_autorizado_en")
      .eq("usuario_id", usuarioId)
      .eq("gimnasio_id", gimnasioId)
      .maybeSingle(),
  ]);
  // Sin el perfil no se sabe la edad: vale lo último guardado.
  if (consentimientos.error || perfil.error) return null;
  return {
    vigentes: (consentimientos.data ?? []).map((c) => ({ tipo: c.tipo, version: c.version_texto, otorgadoEn: c.otorgado_en })),
    edad: {
      fechaNacimiento: perfil.data?.fecha_nacimiento ?? null,
      tutorAutorizadoEn: perfil.data?.tutor_autorizado_en ?? null,
    },
  };
}

export type ResultadoConsentimiento = { ok: true } | { ok: false; mensaje: string };

/** Otorga varios en orden (el onboarding manda términos y privacidad primero); corta en el primer error. */
export async function otorgar(gimnasioId: string, tipos: readonly TipoOtorgable[]): Promise<ResultadoConsentimiento> {
  for (const tipo of tipos) {
    const { error } = await supabase.rpc("otorgar_consentimiento", {
      p_gimnasio: gimnasioId,
      p_tipo: tipo,
      p_version: versionVigente(tipo),
    });
    if (error) return { ok: false, mensaje: mensajeDeConsentimiento(error.message) };
  }
  return { ok: true };
}

export async function retirar(gimnasioId: string, tipo: TipoOtorgable): Promise<ResultadoConsentimiento> {
  const { error } = await supabase.rpc("retirar_consentimiento", { p_gimnasio: gimnasioId, p_tipo: tipo });
  return error ? { ok: false, mensaje: mensajeDeConsentimiento(error.message) } : { ok: true };
}
