import type { TipoEjercicio } from "../dominio/enums.ts";
import type { EjercicioParaMetricas, SerieParaMetricas } from "./tipos.ts";

/** RN-EN-05 / SU-06: solo cuentan series completadas que no sean de calentamiento. */
export function serieCuenta(serie: SerieParaMetricas): boolean {
  return serie.completada && serie.tipoSerie !== "calentamiento";
}

export type KilosEfectivos =
  | { tipo: "kilos"; kg: number }
  | { tipo: "sin_peso_corporal" }
  | { tipo: "no_aplica" };

/**
 * Kilos efectivos de una serie (RN-EN-07, PA-11 resuelta el 2026-11-30):
 * - con carga: los kilos cargados;
 * - peso corporal: peso del socio; con lastre: peso + lastre; asistido: peso − asistencia (mínimo 0);
 * - sin peso corporal registrado: se informa para excluirla.
 */
export function kilosEfectivos(
  tipo: TipoEjercicio,
  serie: SerieParaMetricas,
  pesoCorporalKg: number | null,
): KilosEfectivos {
  const cargados = serie.pesoKg ?? 0;
  switch (tipo) {
    case "peso_reps":
    case "duracion_peso":
    case "peso_distancia":
      return { tipo: "kilos", kg: cargados };
    case "reps_peso_corporal":
    case "peso_corporal_lastre":
    case "peso_corporal_asistido": {
      if (pesoCorporalKg == null || pesoCorporalKg <= 0) return { tipo: "sin_peso_corporal" };
      if (tipo === "reps_peso_corporal") return { tipo: "kilos", kg: pesoCorporalKg };
      if (tipo === "peso_corporal_lastre") return { tipo: "kilos", kg: pesoCorporalKg + cargados };
      return { tipo: "kilos", kg: Math.max(0, pesoCorporalKg - cargados) };
    }
    case "duracion":
    case "distancia_duracion":
      return { tipo: "no_aplica" };
  }
}

const TIPOS_CON_REPS: ReadonlySet<TipoEjercicio> = new Set([
  "peso_reps",
  "reps_peso_corporal",
  "peso_corporal_lastre",
  "peso_corporal_asistido",
]);

export type VolumenSerie =
  | { cuenta: true; volumenKg: number }
  | { cuenta: false; motivo: "no_cuenta" | "sin_reps" | "sin_peso_corporal" };

/** Volumen de una serie = kilos efectivos × repeticiones. */
export function volumenSerie(
  tipo: TipoEjercicio,
  serie: SerieParaMetricas,
  pesoCorporalKg: number | null,
): VolumenSerie {
  if (!serieCuenta(serie)) return { cuenta: false, motivo: "no_cuenta" };
  if (!TIPOS_CON_REPS.has(tipo) || !serie.reps) return { cuenta: false, motivo: "sin_reps" };
  const kilos = kilosEfectivos(tipo, serie, pesoCorporalKg);
  if (kilos.tipo === "sin_peso_corporal") return { cuenta: false, motivo: "sin_peso_corporal" };
  if (kilos.tipo === "no_aplica") return { cuenta: false, motivo: "sin_reps" };
  return { cuenta: true, volumenKg: kilos.kg * serie.reps };
}

export interface VolumenEntrenamiento {
  volumenKg: number;
  /** Series de peso corporal que no sumaron porque el socio no registró su peso. */
  seriesExcluidasSinPesoCorporal: number;
}

export function volumenEntrenamiento(
  ejercicios: readonly EjercicioParaMetricas[],
  pesoCorporalKg: number | null,
): VolumenEntrenamiento {
  let volumenKg = 0;
  let seriesExcluidasSinPesoCorporal = 0;
  for (const ejercicio of ejercicios) {
    for (const serie of ejercicio.series) {
      const v = volumenSerie(ejercicio.tipo, serie, pesoCorporalKg);
      if (v.cuenta) volumenKg += v.volumenKg;
      else if (v.motivo === "sin_peso_corporal") seriesExcluidasSinPesoCorporal += 1;
    }
  }
  return { volumenKg, seriesExcluidasSinPesoCorporal };
}
