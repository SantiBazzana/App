import {
  cargaDeDietaSchema,
  miDietaSchema,
  miNutricionistaSchema,
  nutricionistaDisponibleSchema,
  type CargaDeDieta,
  type DiaDeDieta,
  type MiDieta,
  type MiNutricionista,
  type MomentoComida,
  type SeccionNutricionista,
  type NutricionistaDisponible,
} from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import { escribirConDato } from "@/lib/diario";
import { supabase } from "@/lib/supabase";

/**
 * Nutricionista de la cadena y su dieta (C-55). Las reglas (sedes en común, consentimientos, tutor,
 * cadena activa) las decide la base; dejar de compartir es retirar el consentimiento.
 */

const ERRORES = ["NUTRICIONISTA_NO_DISPONIBLE", "SIN_CONSENTIMIENTO", "REQUIERE_AUTORIZACION_TUTOR", "CADENA_SUSPENDIDA", "NO_ES_MIEMBRO", "SIN_NUTRICIONISTA", "SECCIONES_INVALIDAS", "CONSENTIMIENTO_DESACTUALIZADO"] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: string): v is ErrorConocido => (ERRORES as readonly string[]).includes(v);

const mensajeDeNutricionista = (codigo: string): string =>
  esConocido(codigo) ? t(`nutricionista.errores.${codigo}`) : t("nutricionista.errores.generico");

export type ResultadoNutricionista = { ok: true } | { ok: false; mensaje: string; codigo?: string };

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

export async function compartirConNutricionista(gimnasioId: string, secciones: readonly SeccionNutricionista[]): Promise<ResultadoNutricionista> {
  const { error } = await supabase.rpc("compartir_con_nutricionista", { p_gimnasio: gimnasioId, p_secciones: [...secciones] });
  return error ? { ok: false, mensaje: mensajeDeNutricionista(error.message), codigo: error.message } : { ok: true };
}

// ---------------------------------------------------------------- cargar al diario (C-55b)

const ERRORES_DE_CARGA = ["SIN_CONEXION", "SIN_DIETA", "SIN_ITEMS", "SIN_CONSENTIMIENTO", "REQUIERE_AUTORIZACION_TUTOR", "CADENA_SUSPENDIDA", "CARGA_NO_DISPONIBLE"] as const;

function mensajeDeCarga(codigo: string): string {
  // Un corte en medio del pedido llega como error de red, no como código de la base.
  const clave = /network|fetch/i.test(codigo) ? "SIN_CONEXION" : codigo;
  const conocido = ERRORES_DE_CARGA.find((e) => e === clave);
  return t(`dieta.errores.${conocido ?? "generico"}`);
}

export type ResultadoDeCarga = { ok: true; carga: CargaDeDieta } | { ok: false; mensaje: string };

export async function cargarComidaDeDieta(gimnasioId: string, dia: DiaDeDieta, momento: MomentoComida, repetir: boolean): Promise<ResultadoDeCarga> {
  const r = await escribirConDato<unknown>(() =>
    supabase.rpc("cargar_comida_de_dieta", { p_gimnasio: gimnasioId, p_dia: dia, p_momento: momento, p_repetir: repetir }),
  );
  if (!r.ok) return { ok: false, mensaje: mensajeDeCarga(r.codigo) };
  const carga = cargaDeDietaSchema.safeParse(r.dato);
  return carga.success ? { ok: true, carga: carga.data } : { ok: false, mensaje: mensajeDeCarga("generico") };
}

export async function deshacerCargaDeDieta(cargaId: string): Promise<ResultadoNutricionista> {
  const r = await escribirConDato(() => supabase.rpc("deshacer_carga_de_dieta", { p_carga: cargaId }));
  return r.ok ? { ok: true } : { ok: false, mensaje: mensajeDeCarga(r.codigo) };
}

export const nombreDe = (p: { nombre: string | null; apellido: string | null }) => [p.nombre, p.apellido].filter(Boolean).join(" ");
