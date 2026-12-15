import { redondear } from "../util/redondear.ts";
import type { FechaISO } from "./edad.ts";
import { metaDelDia, type MetaGuardada } from "./metas-del-dia.ts";

/** Totales de un día con al menos un ítem registrado (lo que devuelve `dias_nutricion`). */
export interface DiaNutricion {
  fecha: FechaISO;
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
}

/** Semana de lunes a domingo o mes calendario, con las dos puntas incluidas (C-53, D5). */
export interface PeriodoHistorial {
  tipo: "semana" | "mes";
  desde: FechaISO;
  hasta: FechaISO;
}

export interface FilaHistorialNutricion extends DiaNutricion {
  conRegistro: boolean;
  huboEntreno: boolean;
  metaKcal: number | null;
}

export interface PromedioHistorialNutricion {
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
  /** Meta promedio de los días con registro que tienen meta; null si ninguno la tiene. */
  metaKcal: number | null;
}

export interface ResumenHistorialNutricion {
  /** Un día por fila, desde el inicio del período hasta hoy o el final del período. */
  filas: FilaHistorialNutricion[];
  /** Promedio por día de los días con registro; null si no hay ninguno. */
  promedio: PromedioHistorialNutricion | null;
  diasConRegistro: number;
  diasTranscurridos: number;
}

const DIA_MS = 86_400_000;

function aUtc(fecha: FechaISO): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) throw new Error(`Fecha inválida, se espera AAAA-MM-DD: ${fecha}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

const deUtc = (ms: number): FechaISO => new Date(ms).toISOString().slice(0, 10);

/** Suma (o resta) días a una fecha de calendario. */
export function sumarDias(fecha: FechaISO, dias: number): FechaISO {
  return deUtc(aUtc(fecha) + dias * DIA_MS);
}

/** La semana (lunes a domingo) que contiene la fecha. */
export function semanaDe(fecha: FechaISO): PeriodoHistorial {
  const diaSemana = (new Date(aUtc(fecha)).getUTCDay() + 6) % 7; // lunes = 0
  const desde = sumarDias(fecha, -diaSemana);
  return { tipo: "semana", desde, hasta: sumarDias(desde, 6) };
}

/** El mes calendario que contiene la fecha. */
export function mesDe(fecha: FechaISO): PeriodoHistorial {
  const d = new Date(aUtc(fecha));
  const anio = d.getUTCFullYear();
  const mes = d.getUTCMonth();
  return { tipo: "mes", desde: deUtc(Date.UTC(anio, mes, 1)), hasta: deUtc(Date.UTC(anio, mes + 1, 0)) };
}

const delMismoTipo = (p: PeriodoHistorial, fecha: FechaISO) => (p.tipo === "semana" ? semanaDe(fecha) : mesDe(fecha));

export const periodoAnterior = (p: PeriodoHistorial): PeriodoHistorial => delMismoTipo(p, sumarDias(p.desde, -1));
export const periodoSiguiente = (p: PeriodoHistorial): PeriodoHistorial => delMismoTipo(p, sumarDias(p.hasta, 1));

/**
 * Historial de un período (spec historial-nutricional): kcal de cada día contra la meta de ese día
 * (de entreno si entrenó, RN-NU-03) y promedios de los días con registro, sin contar los vacíos.
 */
export function resumenHistorialNutricion(entrada: {
  periodo: PeriodoHistorial;
  hoy: FechaISO;
  dias: readonly DiaNutricion[];
  metas: readonly MetaGuardada[];
  diasConEntreno: readonly FechaISO[];
}): ResumenHistorialNutricion {
  const { periodo, hoy, metas } = entrada;
  const porFecha = new Map(entrada.dias.map((d) => [d.fecha, d]));
  const entrenos = new Set(entrada.diasConEntreno);
  const fin = periodo.hasta < hoy ? periodo.hasta : hoy;

  const filas: FilaHistorialNutricion[] = [];
  for (let f = periodo.desde; f <= fin; f = sumarDias(f, 1)) {
    const registrado = porFecha.get(f);
    const huboEntreno = entrenos.has(f);
    filas.push({
      fecha: f,
      kcal: registrado?.kcal ?? 0,
      proteinasG: registrado?.proteinasG ?? 0,
      carbohidratosG: registrado?.carbohidratosG ?? 0,
      grasasG: registrado?.grasasG ?? 0,
      conRegistro: registrado !== undefined,
      huboEntreno,
      metaKcal: metaDelDia(metas, f, huboEntreno)?.kcal ?? null,
    });
  }

  const conRegistro = filas.filter((f) => f.conRegistro);
  const n = conRegistro.length;
  const prom = (valor: (f: FilaHistorialNutricion) => number) => conRegistro.reduce((s, f) => s + valor(f), 0) / n;
  const conMeta = conRegistro.filter((f) => f.metaKcal !== null);

  return {
    filas,
    diasConRegistro: n,
    diasTranscurridos: filas.length,
    promedio:
      n === 0
        ? null
        : {
            kcal: redondear(prom((f) => f.kcal), 0),
            proteinasG: redondear(prom((f) => f.proteinasG), 1),
            carbohidratosG: redondear(prom((f) => f.carbohidratosG), 1),
            grasasG: redondear(prom((f) => f.grasasG), 1),
            metaKcal: conMeta.length ? redondear(conMeta.reduce((s, f) => s + (f.metaKcal ?? 0), 0) / conMeta.length, 0) : null,
          },
  };
}
