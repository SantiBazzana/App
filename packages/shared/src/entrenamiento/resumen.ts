import { MUSCULOS, type Musculo } from "../dominio/enums";
import { distribucionMuscular } from "./distribucion-muscular";
import type { EjercicioParaMetricas } from "./tipos";
import { serieCuenta, volumenEntrenamiento } from "./volumen";

export interface DatosResumen {
  /** ISO del inicio de la sesión. */
  inicio: string;
  /** ISO del fin; null si todavía no terminó. */
  fin: string | null;
  ejercicios: readonly EjercicioParaMetricas[];
  pesoCorporalKg: number | null;
}

export interface MusculoTrabajado {
  musculo: Musculo;
  series: number;
}

export interface ResumenEntrenamiento {
  duracionMin: number;
  volumenKg: number;
  /** Series que cuentan (RN-EN-05): completadas y no de calentamiento. */
  series: number;
  /** Series de peso corporal que no suman volumen porque el socio no registró su peso. */
  seriesSinPesoCorporal: number;
  /** De más a menos series; en empate, por nombre. */
  musculos: MusculoTrabajado[];
}

/**
 * Resumen al terminar (US-032). Solo compone los cálculos de dominio existentes:
 * no agrega fórmulas, así que no entra en la paridad SQL de C-14.
 */
export function resumenDeEntrenamiento({ inicio, fin, ejercicios, pesoCorporalKg }: DatosResumen): ResumenEntrenamiento {
  const ms = fin ? Date.parse(fin) - Date.parse(inicio) : 0;
  const volumen = volumenEntrenamiento(ejercicios, pesoCorporalKg);
  const series = ejercicios.reduce((n, e) => n + e.series.filter(serieCuenta).length, 0);
  const distribucion = distribucionMuscular(ejercicios);
  const musculos = MUSCULOS.flatMap((musculo) => {
    const total = distribucion[musculo];
    return total ? [{ musculo, series: total }] : [];
  }).sort((a, b) => b.series - a.series || a.musculo.localeCompare(b.musculo));
  return {
    duracionMin: Math.max(0, Math.floor(ms / 60_000)),
    volumenKg: volumen.volumenKg,
    series,
    seriesSinPesoCorporal: volumen.seriesExcluidasSinPesoCorporal,
    musculos,
  };
}
