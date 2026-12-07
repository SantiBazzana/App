import {
  armarParametrosDeMeta,
  calcularMetas,
  camposConError,
  crearCuestionarioNutricionalSchema,
  kcalDeMacros,
  metaEditadaSchema,
  pesoIngresadoAKg,
  type FechaISO,
  type MetaEditada,
  type MetasNutricionales,
  type NivelActividad,
  type Objetivo,
  type ParametrosDeMeta,
  type Sexo,
  type TipoDia,
  type UnidadPeso,
} from "@app/shared";

/**
 * Formulario de objetivos y metas (C-22): de lo tipeado a números y de vuelta. Los rangos y el
 * cálculo vienen de @app/shared; acá solo se traduce el texto de los campos.
 */

/** Número tipeado, con coma o punto decimal; null si está vacío o no es un número. */
export function numeroTipeado(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

export interface DatosTipeados {
  sexo: Sexo | null;
  fechaNacimiento: FechaISO | null;
  alturaCm: string;
  /** En la unidad del socio. */
  peso: string;
}

export interface DatosPersonales {
  sexo: Sexo;
  fechaNacimiento: FechaISO;
  alturaCm: number;
  pesoKg: number;
}

export type CampoDatos = "sexo" | "fechaNacimiento" | "alturaCm" | "peso";
export type ResultadoDatos = { ok: true; datos: DatosPersonales } | { ok: false; errores: Partial<Record<CampoDatos, true>> };

export function leerDatos(d: DatosTipeados, unidad: UnidadPeso, hoy: FechaISO): ResultadoDatos {
  const peso = numeroTipeado(d.peso);
  const candidato = {
    sexo: d.sexo ?? undefined,
    fechaNacimiento: d.fechaNacimiento ?? undefined,
    alturaCm: numeroTipeado(d.alturaCm) ?? undefined,
    pesoKg: peso === null ? undefined : pesoIngresadoAKg(peso, unidad),
  };
  const r = crearCuestionarioNutricionalSchema(hoy)
    .pick({ sexo: true, fechaNacimiento: true, alturaCm: true, pesoKg: true })
    .safeParse(candidato);
  if (r.success) return { ok: true, datos: r.data };
  const errores: Partial<Record<CampoDatos, true>> = {};
  for (const campo of camposConError(r)) errores[campo === "pesoKg" ? "peso" : (campo as CampoDatos)] = true;
  return { ok: false, errores };
}

/** Metas calculadas y los datos del cálculo; null si el objetivo no se permite (menor y bajar grasa). */
export function calcularMetasDelCuestionario(
  datos: DatosPersonales,
  nivelActividad: NivelActividad,
  objetivo: Objetivo,
  hoy: FechaISO,
): { metas: MetasNutricionales; parametros: ParametrosDeMeta } | null {
  const perfil = { ...datos, nivelActividad, objetivo };
  const r = calcularMetas(perfil, hoy);
  if (!r.ok) return null;
  const { kcal, proteinasG, carbohidratosG, grasasG } = r.valor;
  return { metas: { kcal, proteinasG, carbohidratosG, grasasG }, parametros: armarParametrosDeMeta(perfil, hoy) };
}

export interface ValoresTexto {
  kcal: string;
  proteinasG: string;
  carbohidratosG: string;
  grasasG: string;
  aguaMl: string;
}

export function valoresDeMeta(m: MetasNutricionales & { aguaMl?: number | null }): ValoresTexto {
  return {
    kcal: String(m.kcal),
    proteinasG: String(m.proteinasG),
    carbohidratosG: String(m.carbohidratosG),
    grasasG: String(m.grasasG),
    aguaMl: m.aguaMl == null ? "" : String(m.aguaMl),
  };
}

export type ResultadoValores = { ok: true; meta: MetaEditada } | { ok: false; errores: Partial<Record<keyof ValoresTexto, true>> };

export function leerValores(v: ValoresTexto): ResultadoValores {
  const r = metaEditadaSchema.safeParse({
    kcal: numeroTipeado(v.kcal) ?? undefined,
    proteinasG: numeroTipeado(v.proteinasG) ?? undefined,
    carbohidratosG: numeroTipeado(v.carbohidratosG) ?? undefined,
    grasasG: numeroTipeado(v.grasasG) ?? undefined,
    aguaMl: v.aguaMl.trim() === "" ? null : (numeroTipeado(v.aguaMl) ?? undefined),
  });
  if (r.success) return { ok: true, meta: r.data };
  const errores: Partial<Record<keyof ValoresTexto, true>> = {};
  for (const campo of camposConError(r)) errores[campo as keyof ValoresTexto] = true;
  return { ok: false, errores };
}

/** Kcal que suman los macros tipeados; un campo vacío o inválido cuenta 0. */
export function sumaTipeada(v: ValoresTexto): number {
  return kcalDeMacros({
    proteinasG: numeroTipeado(v.proteinasG) ?? 0,
    carbohidratosG: numeroTipeado(v.carbohidratosG) ?? 0,
    grasasG: numeroTipeado(v.grasasG) ?? 0,
  });
}

export interface ValoresIniciales {
  distintas: boolean;
  todos: ValoresTexto;
  entreno: ValoresTexto;
  descanso: ValoresTexto;
}

const VACIOS: ValoresTexto = { kcal: "", proteinasG: "", carbohidratosG: "", grasasG: "", aguaMl: "" };

/**
 * Lo que arranca el editor: la configuración guardada (una meta o el par) o, si se acaba de
 * calcular, el cálculo en todas, conservando el agua guardada.
 */
export function valoresIniciales(
  guardadas: readonly (MetasNutricionales & { tipoDia: TipoDia; aguaMl: number | null })[],
  calculadas: MetasNutricionales | null,
): ValoresIniciales {
  const de = (tipo: TipoDia): ValoresTexto => {
    const fila = guardadas.find((m) => m.tipoDia === tipo) ?? guardadas[0];
    const base = calculadas ?? fila;
    return base ? valoresDeMeta({ ...base, aguaMl: fila?.aguaMl ?? null }) : VACIOS;
  };
  return { distintas: guardadas.some((m) => m.tipoDia !== "todos"), todos: de("todos"), entreno: de("entreno"), descanso: de("descanso") };
}
