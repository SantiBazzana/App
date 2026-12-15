import { redondear } from "../util/redondear.ts";
import type { EjercicioParaMetricas } from "./tipos.ts";
import { kilosEfectivos, serieCuenta } from "./volumen.ts";

/** SU-08: más allá de 12 repeticiones Epley pierde precisión y no se estima. */
export const MAX_REPS_1RM = 12;

/**
 * 1RM estimado con Epley: peso × (1 + reps / 30), a un decimal (RN-PR-01).
 * Con 1 repetición devuelve el peso. Devuelve null si no corresponde estimar.
 */
export function estimar1RM(kilos: number, reps: number): number | null {
  if (!(kilos > 0) || !(reps > 0) || reps > MAX_REPS_1RM) return null;
  if (reps === 1) return redondear(kilos, 1);
  return redondear(kilos * (1 + reps / 30), 1);
}

/** Mejor 1RM estimado entre las series que cuentan de un ejercicio. */
export function mejor1RM(ejercicio: EjercicioParaMetricas, pesoCorporalKg: number | null): number | null {
  let mejor: number | null = null;
  for (const serie of ejercicio.series) {
    if (!serieCuenta(serie) || !serie.reps) continue;
    const kilos = kilosEfectivos(ejercicio.tipo, serie, pesoCorporalKg);
    if (kilos.tipo !== "kilos") continue;
    const estimado = estimar1RM(kilos.kg, serie.reps);
    if (estimado != null && (mejor == null || estimado > mejor)) mejor = estimado;
  }
  return mejor;
}
