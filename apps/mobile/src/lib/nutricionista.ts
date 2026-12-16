import {
  miDietaSchema,
  miNutricionistaSchema,
  nutricionistaDisponibleSchema,
  type MiDieta,
  type MiNutricionista,
  type NutricionistaDisponible,
} from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import { supabase } from "@/lib/supabase";

/**
 * Nutricionista de la cadena y su dieta (C-55). Las reglas (sedes en común, consentimientos, tutor,
 * cadena activa) las decide la base; dejar de compartir es retirar el consentimiento.
 */

const ERRORES = ["NUTRICIONISTA_NO_DISPONIBLE", "SIN_CONSENTIMIENTO", "REQUIERE_AUTORIZACION_TUTOR", "CADENA_SUSPENDIDA", "NO_ES_MIEMBRO"] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: string): v is ErrorConocido => (ERRORES as readonly string[]).includes(v);

const mensajeDeNutricionista = (codigo: string): string =>
  esConocido(codigo) ? t(`nutricionista.errores.${codigo}`) : t("nutricionista.errores.generico");

export type ResultadoNutricionista = { ok: true } | { ok: false; mensaje: string };

/** `null` si no se pudo leer (sin conexión): la pantalla no inventa un estado. */
async function leer<T>(esquema: z.ZodType<T>, funcion: "mi_nutricionista" | "nutricionistas_disponibles" | "mi_dieta", gimnasioId: string): Promise<T | null> {
  try {
    const { data, error } = await supabase.rpc(funcion, { p_gimnasio: gimnasioId });
    const r = error ? null : esquema.safeParse(data);
    return r?.success ? r.data : null;
  } catch {
    return null;
  }
}

export const traerMiNutricionista = (gimnasioId: string): Promise<MiNutricionista | null> => leer(miNutricionistaSchema, "mi_nutricionista", gimnasioId);

export const traerNutricionistas = (gimnasioId: string): Promise<NutricionistaDisponible[] | null> =>
  leer(z.array(nutricionistaDisponibleSchema), "nutricionistas_disponibles", gimnasioId);

export const traerMiDieta = (gimnasioId: string): Promise<MiDieta | null> => leer(miDietaSchema, "mi_dieta", gimnasioId);

export async function elegirNutricionista(gimnasioId: string, nutricionistaId: string): Promise<ResultadoNutricionista> {
  const { error } = await supabase.rpc("elegir_nutricionista", { p_gimnasio: gimnasioId, p_nutricionista: nutricionistaId });
  return error ? { ok: false, mensaje: mensajeDeNutricionista(error.message) } : { ok: true };
}

export async function quitarMiDieta(gimnasioId: string): Promise<ResultadoNutricionista> {
  const { error } = await supabase.rpc("quitar_mi_dieta", { p_gimnasio: gimnasioId });
  return error ? { ok: false, mensaje: mensajeDeNutricionista(error.message) } : { ok: true };
}

export const nombreDe = (p: { nombre: string | null; apellido: string | null }) => [p.nombre, p.apellido].filter(Boolean).join(" ");
