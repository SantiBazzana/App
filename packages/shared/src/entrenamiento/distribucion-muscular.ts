import type { Musculo } from "../dominio/enums";
import type { EjercicioParaMetricas } from "./tipos";
import { serieCuenta } from "./volumen";

/** SU-09: cada serie suma 1 al músculo primario y 0,5 a cada secundario. */
export const PESO_MUSCULO_SECUNDARIO = 0.5;

export type DistribucionMuscular = Partial<Record<Musculo, number>>;

export function distribucionMuscular(ejercicios: readonly EjercicioParaMetricas[]): DistribucionMuscular {
  const total: DistribucionMuscular = {};
  const sumar = (musculo: Musculo, valor: number) => {
    total[musculo] = (total[musculo] ?? 0) + valor;
  };
  for (const ejercicio of ejercicios) {
    const series = ejercicio.series.filter(serieCuenta).length;
    if (series === 0) continue;
    sumar(ejercicio.musculoPrimario, series);
    for (const secundario of ejercicio.musculosSecundarios) {
      sumar(secundario, series * PESO_MUSCULO_SECUNDARIO);
    }
  }
  return total;
}
