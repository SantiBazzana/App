import type { TipoEjercicio } from "../dominio/enums.ts";
import { fechaLocal, lunesDeSemana, semanaLocal } from "./racha.ts";
import type { EjercicioParaMetricas, SerieParaMetricas } from "./tipos.ts";
import { estimar1RM } from "./uno-rm.ts";
import { kilosEfectivos, serieCuenta, volumenEntrenamiento, volumenSerie } from "./volumen.ts";

/**
 * Cálculos del progreso del socio (C-18, US-040 a US-042). Componen las fórmulas existentes
 * (volumen, Epley, semana local): no agregan fórmulas nuevas, así que no entran en la paridad SQL.
 */

type EjercicioConSeries = Pick<EjercicioParaMetricas, "tipo" | "series">;

/** Suma de las repeticiones de las series que cuentan. Las series sin repeticiones no suman. */
export function repeticionesDeEntrenamiento(ejercicios: readonly EjercicioConSeries[]): number {
  let reps = 0;
  for (const e of ejercicios) for (const serie of e.series) if (serieCuenta(serie)) reps += serie.reps ?? 0;
  return reps;
}

export function seriesQueCuentan(ejercicios: readonly EjercicioConSeries[]): number {
  return ejercicios.reduce((n, e) => n + e.series.filter(serieCuenta).length, 0);
}

// ---------------------------------------------------------------------------------------------
// Mejor serie (D5-A, decidido por el usuario el 2026-12-04)
// ---------------------------------------------------------------------------------------------

export interface SesionDeEjercicio {
  /** ISO del inicio del entrenamiento. */
  inicio: string;
  pesoCorporalKg: number | null;
  series: readonly SerieParaMetricas[];
}

export interface MejorSerie {
  serie: SerieParaMetricas;
  inicio: string;
  /** Kilos efectivos de la serie, si aplica. */
  kilos: number | null;
  unoRm: number | null;
  volumenKg: number | null;
}

const TIPOS_POR_DURACION: ReadonlySet<TipoEjercicio> = new Set(["duracion", "duracion_peso"]);
const TIPOS_POR_DISTANCIA: ReadonlySet<TipoEjercicio> = new Set(["distancia_duracion", "peso_distancia"]);

function candidata(tipo: TipoEjercicio, serie: SerieParaMetricas, sesion: SesionDeEjercicio): MejorSerie {
  const k = kilosEfectivos(tipo, serie, sesion.pesoCorporalKg);
  const kilos = k.tipo === "kilos" ? k.kg : null;
  const tieneReps = !TIPOS_POR_DURACION.has(tipo) && !TIPOS_POR_DISTANCIA.has(tipo);
  const unoRm = kilos != null && tieneReps && serie.reps ? estimar1RM(kilos, serie.reps) : null;
  const v = volumenSerie(tipo, serie, sesion.pesoCorporalKg);
  return { serie, inicio: sesion.inicio, kilos, unoRm, volumenKg: v.cuenta && v.volumenKg > 0 ? v.volumenKg : null };
}

/**
 * La mejor serie entre las que cuentan: mayor 1RM estimado; si ninguna tiene, mayor volumen; si
 * el tipo no suma volumen, más duración, más distancia o más repeticiones, según el tipo.
 * Empate: la más antigua (sesión más vieja y, dentro de la sesión, la primera).
 */
export function mejorSerie(tipo: TipoEjercicio, sesiones: readonly SesionDeEjercicio[]): MejorSerie | null {
  const ordenadas = [...sesiones].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const candidatas = ordenadas.flatMap((sesion) => sesion.series.filter(serieCuenta).map((serie) => candidata(tipo, serie, sesion)));
  if (candidatas.length === 0) return null;

  let valor: (c: MejorSerie) => number;
  if (candidatas.some((c) => c.unoRm != null)) valor = (c) => c.unoRm ?? -1;
  else if (candidatas.some((c) => c.volumenKg != null)) valor = (c) => c.volumenKg ?? -1;
  else if (TIPOS_POR_DURACION.has(tipo)) valor = (c) => c.serie.duracionS ?? 0;
  else if (TIPOS_POR_DISTANCIA.has(tipo)) valor = (c) => c.serie.distanciaM ?? 0;
  else valor = (c) => c.serie.reps ?? 0;

  let mejor = candidatas[0]!;
  for (const c of candidatas) if (valor(c) > valor(mejor)) mejor = c;
  return mejor;
}

// ---------------------------------------------------------------------------------------------
// Métricas de un ejercicio en una sesión
// ---------------------------------------------------------------------------------------------

export interface MetricasDeSesion {
  mejorPesoKg: number | null;
  mejor1RM: number | null;
  volumenKg: number | null;
  reps: number | null;
  mejorDuracionS: number | null;
  duracionTotalS: number | null;
  mejorDistanciaM: number | null;
  mejorSerie: SerieParaMetricas | null;
}

const maximo = (valores: readonly number[]) => (valores.length ? Math.max(...valores) : null);
const suma = (valores: readonly number[]) => (valores.length ? valores.reduce((a, b) => a + b, 0) : null);

/** Métricas de un ejercicio en una sesión, sobre sus series que cuentan. Lo que no aplica queda en null. */
export function metricasDeSesion(
  tipo: TipoEjercicio,
  series: readonly SerieParaMetricas[],
  pesoCorporalKg: number | null,
): MetricasDeSesion {
  const sesion: SesionDeEjercicio = { inicio: "", pesoCorporalKg, series };
  const cuentan = series.filter(serieCuenta).map((serie) => candidata(tipo, serie, sesion));
  const positivos = (xs: readonly (number | null | undefined)[]) => xs.filter((x): x is number => x != null && x > 0);
  const conReps = !TIPOS_POR_DURACION.has(tipo) && !TIPOS_POR_DISTANCIA.has(tipo);
  return {
    mejorPesoKg: maximo(positivos(cuentan.map((c) => c.kilos))),
    mejor1RM: maximo(positivos(cuentan.map((c) => c.unoRm))),
    volumenKg: suma(positivos(cuentan.map((c) => c.volumenKg))),
    reps: conReps ? suma(positivos(cuentan.map((c) => c.serie.reps))) : null,
    mejorDuracionS: maximo(positivos(cuentan.map((c) => c.serie.duracionS))),
    duracionTotalS: suma(positivos(cuentan.map((c) => c.serie.duracionS))),
    mejorDistanciaM: maximo(positivos(cuentan.map((c) => c.serie.distanciaM))),
    mejorSerie: mejorSerie(tipo, [sesion])?.serie ?? null,
  };
}

// ---------------------------------------------------------------------------------------------
// Semanas, calendario y mapa muscular
// ---------------------------------------------------------------------------------------------

export interface SemanaDelPeriodo {
  /** Índice de semana local (ver `semanaLocal`). */
  semana: number;
  /** Lunes de la semana, `AAAA-MM-DD`. */
  lunes: string;
}

/** Las últimas `cantidad` semanas locales (lunes a domingo), terminando en la semana en curso. */
export function semanasDelPeriodo(ahora: Date, zonaHoraria: string, cantidad: number): SemanaDelPeriodo[] {
  const actual = semanaLocal(ahora, zonaHoraria);
  return Array.from({ length: cantidad }, (_, i) => {
    const semana = actual - cantidad + 1 + i;
    return { semana, lunes: lunesDeSemana(semana) };
  });
}

export interface EntrenamientoParaSemana {
  inicio: string;
  duracionS: number;
  volumenKg: number;
  reps: number;
}

export interface MetricasDeSemana extends SemanaDelPeriodo {
  entrenamientos: number;
  duracionS: number;
  volumenKg: number;
  reps: number;
}

/** Duración, volumen y repeticiones por semana local; las semanas sin entrenamientos van en cero. */
export function metricasPorSemana(
  entrenamientos: readonly EntrenamientoParaSemana[],
  ahora: Date,
  zonaHoraria: string,
  cantidad: number,
): MetricasDeSemana[] {
  const semanas = semanasDelPeriodo(ahora, zonaHoraria, cantidad).map((s) => ({ ...s, entrenamientos: 0, duracionS: 0, volumenKg: 0, reps: 0 }));
  const porIndice = new Map(semanas.map((s) => [s.semana, s]));
  for (const e of entrenamientos) {
    const s = porIndice.get(semanaLocal(new Date(e.inicio), zonaHoraria));
    if (!s) continue;
    s.entrenamientos += 1;
    s.duracionS += e.duracionS;
    s.volumenKg += e.volumenKg;
    s.reps += e.reps;
  }
  return semanas;
}

/** Cantidad de entrenamientos por fecha local `AAAA-MM-DD`. */
export function diasEntrenados(entrenamientos: readonly { inicio: string }[], zonaHoraria: string): Record<string, number> {
  const dias: Record<string, number> = {};
  for (const e of entrenamientos) {
    const fecha = fechaLocal(new Date(e.inicio), zonaHoraria);
    dias[fecha] = (dias[fecha] ?? 0) + 1;
  }
  return dias;
}

/**
 * Escalones de color del mapa muscular (D4). Umbrales provisorios, en un solo lugar: se ajustan
 * con datos reales sin tocar specs (design, Open Questions).
 */
export const UMBRALES_NIVEL_MUSCULAR = [3, 6, 10] as const;
export type NivelMuscular = 0 | 1 | 2 | 3 | 4;

export function nivelMuscular(series: number): NivelMuscular {
  if (!(series > 0)) return 0;
  const [a, b, c] = UMBRALES_NIVEL_MUSCULAR;
  if (series <= a) return 1;
  if (series <= b) return 2;
  if (series <= c) return 3;
  return 4;
}

// ---------------------------------------------------------------------------------------------
// Entrenamiento del teléfono con la forma que devuelve el servidor (D3)
// ---------------------------------------------------------------------------------------------

export interface EntrenamientoParaProgreso {
  id: string;
  titulo: string;
  inicio: string;
  fin: string;
  duracionS: number;
  volumenKg: number;
  reps: number;
  series: number;
  /** Series que cuentan por ejercicio; sin los ejercicios que no tienen ninguna. */
  ejercicios: { ejercicioId: string; series: number }[];
}

export interface EntrenamientoLocalParaProgreso {
  id: string;
  titulo: string;
  inicio: string;
  fin: string;
  pesoCorporalKg: number | null;
  ejercicios: readonly (EjercicioConSeries & { ejercicioId: string })[];
}

export function entrenamientoParaProgreso(e: EntrenamientoLocalParaProgreso): EntrenamientoParaProgreso {
  const ejercicios = e.ejercicios.map((x) => ({ ...x, musculoPrimario: "cuerpo_completo" as const, musculosSecundarios: [] }));
  return {
    id: e.id,
    titulo: e.titulo,
    inicio: e.inicio,
    fin: e.fin,
    duracionS: Math.max(0, Math.floor((Date.parse(e.fin) - Date.parse(e.inicio)) / 1000)),
    volumenKg: volumenEntrenamiento(ejercicios, e.pesoCorporalKg).volumenKg,
    reps: repeticionesDeEntrenamiento(e.ejercicios),
    series: seriesQueCuentan(e.ejercicios),
    ejercicios: e.ejercicios
      .map((x) => ({ ejercicioId: x.ejercicioId, series: x.series.filter(serieCuenta).length }))
      .filter((x) => x.series > 0),
  };
}
