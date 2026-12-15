import type { Musculo, TipoEjercicio, TipoSerie } from "../dominio/enums.ts";

/** Datos mínimos de una serie para calcular métricas. Unidades canónicas: kg, m, s (regla dura 7). */
export interface SerieParaMetricas {
  tipoSerie: TipoSerie;
  completada: boolean;
  /** Kilos cargados; en peso corporal con lastre es el lastre y en asistido es la asistencia. */
  pesoKg?: number | null;
  reps?: number | null;
  duracionS?: number | null;
  distanciaM?: number | null;
}

export interface EjercicioParaMetricas {
  tipo: TipoEjercicio;
  musculoPrimario: Musculo;
  musculosSecundarios: readonly Musculo[];
  series: readonly SerieParaMetricas[];
}
