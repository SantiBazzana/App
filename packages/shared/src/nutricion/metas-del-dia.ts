import type { NivelActividad, Sexo, TipoDia } from "../dominio/enums.ts";
import { redondear } from "../util/redondear.ts";
import { calcularEdad, type FechaISO } from "./edad.ts";
import type { PerfilNutricional } from "./metas.ts";

/** Una meta guardada (fila de `meta_nutricional`, en términos del dominio). */
export interface MetaGuardada {
  vigenteDesde: FechaISO;
  tipoDia: TipoDia;
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
  aguaMl: number | null;
}

export interface Macros {
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
}

/**
 * Meta vigente de una fecha (spec metas-nutricionales, design D7). La configuración vigente es la
 * del día más reciente con metas que no sea posterior a la fecha; con un par entreno/descanso,
 * elige según si ese día hubo un entrenamiento registrado (RN-NU-03).
 */
export function metaDelDia<M extends MetaGuardada>(metas: readonly M[], fecha: FechaISO, huboEntreno: boolean): M | null {
  let vigente: FechaISO | null = null;
  for (const m of metas) {
    if (m.vigenteDesde <= fecha && (vigente === null || m.vigenteDesde > vigente)) vigente = m.vigenteDesde;
  }
  if (vigente === null) return null;
  const delDia = metas.filter((m) => m.vigenteDesde === vigente);
  const todos = delDia.find((m) => m.tipoDia === "todos");
  if (todos) return todos;
  return delDia.find((m) => m.tipoDia === (huboEntreno ? "entreno" : "descanso")) ?? null;
}

const KCAL_POR_G = { proteinas: 4, carbohidratos: 4, grasas: 9 } as const;

/** Kcal que suman los macros (4/4/9), redondeadas al entero. */
export function kcalDeMacros(m: Macros): number {
  return redondear(
    m.proteinasG * KCAL_POR_G.proteinas + m.carbohidratosG * KCAL_POR_G.carbohidratos + m.grasasG * KCAL_POR_G.grasas,
    0,
  );
}

/** Diferencia a partir de la cual la app avisa que los macros no suman la meta (design D5). */
export const TOLERANCIA_MACROS = 0.05;

export function diferenciaDeMacrosNotable(kcal: number, m: Macros): boolean {
  if (kcal <= 0) return false;
  return Math.abs(kcalDeMacros(m) - kcal) / kcal > TOLERANCIA_MACROS;
}

/** Entradas del cálculo que se guardan en `meta_nutricional.parametros` (design D2). */
export type ParametrosDeMeta = {
  version: 1;
  sexo: Sexo;
  edad: number;
  pesoKg: number;
  alturaCm: number;
  nivelActividad: NivelActividad;
};

export function armarParametrosDeMeta(perfil: PerfilNutricional, hoy: FechaISO): ParametrosDeMeta {
  return {
    version: 1,
    sexo: perfil.sexo,
    edad: calcularEdad(perfil.fechaNacimiento, hoy),
    pesoKg: redondear(perfil.pesoKg, 1),
    alturaCm: perfil.alturaCm,
    nivelActividad: perfil.nivelActividad,
  };
}
