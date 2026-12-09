import {
  etiquetas,
  historialACsv,
  nombreArchivoHistorial,
  tipoEjercicioSchema,
  tipoSerieSchema,
  type TipoSerie,
  type UnidadPeso,
} from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import type { FilaDeExportacion } from "@/offline/historial-local";
import type { ArchivoParaCompartir } from "./compartir-archivo";
import { supabase } from "./supabase";

/** Exportar el historial en CSV (C-19, design D1, D3 y D4): lectura del servidor y armado del archivo. */

// Servidor (validado con Zod: regla dura 5). Las columnas numéricas pueden llegar como texto (numeric).
const nulo = z.coerce.number().nullable();
const filaSchema = z.object({
  entrenamiento_id: z.string(),
  inicio: z.string(),
  titulo: z.string().nullable(),
  ejercicio_nombre: z.string().nullable(),
  tipo_ejercicio: tipoEjercicioSchema,
  numero: z.coerce.number(),
  tipo_serie: tipoSerieSchema,
  peso_kg: nulo,
  reps: nulo,
  duracion_s: nulo,
  distancia_m: nulo,
  rpe: nulo,
  rir: nulo,
});

export function seriesDesdeServidor(filas: unknown): FilaDeExportacion[] {
  return z.array(filaSchema).parse(filas).map((f) => ({
    entrenamientoId: f.entrenamiento_id,
    inicio: f.inicio,
    titulo: f.titulo,
    ejercicioNombre: f.ejercicio_nombre,
    tipoEjercicio: f.tipo_ejercicio,
    numero: f.numero,
    tipoSerie: f.tipo_serie,
    pesoKg: f.peso_kg,
    reps: f.reps,
    duracionS: f.duracion_s,
    distanciaM: f.distancia_m,
    rpe: f.rpe,
    rir: f.rir,
  }));
}

export async function traerSeriesParaExportar(gimnasioId: string): Promise<FilaDeExportacion[]> {
  const { data, error } = await supabase.rpc("series_para_exportar", { p_gimnasio: gimnasioId });
  if (error) throw error;
  return seriesDesdeServidor(data);
}

export function resumenDeHistorial(filas: readonly FilaDeExportacion[]): { entrenamientos: number; series: number } {
  return { entrenamientos: new Set(filas.map((f) => f.entrenamientoId)).size, series: filas.length };
}

const etiquetasTipoSerie = (): Record<TipoSerie, string> => ({
  calentamiento: t("sesion.serie.calentamiento"),
  normal: t("sesion.serie.normal"),
  fallo: t("sesion.serie.fallo"),
  drop: t("sesion.serie.drop"),
});

export function archivoDeHistorial(
  filas: readonly FilaDeExportacion[],
  { unidadPeso, zona, ahora }: { unidadPeso: UnidadPeso; zona: string; ahora: Date },
): ArchivoParaCompartir {
  const c = "exportarHistorial.columnas";
  return {
    nombre: nombreArchivoHistorial(ahora, zona),
    contenido: historialACsv(filas, {
      unidadPeso,
      zona,
      encabezados: {
        fecha: t(`${c}.fecha`),
        entrenamiento: t(`${c}.entrenamiento`),
        ejercicio: t(`${c}.ejercicio`),
        tipoEjercicio: t(`${c}.tipoEjercicio`),
        serie: t(`${c}.serie`),
        tipoSerie: t(`${c}.tipoSerie`),
        pesoKg: t(`${c}.pesoKg`),
        pesoLb: t(`${c}.pesoLb`),
        repeticiones: t(`${c}.repeticiones`),
        duracion: t(`${c}.duracion`),
        distancia: t(`${c}.distancia`),
        rpe: t(`${c}.rpe`),
        rir: t(`${c}.rir`),
      },
      etiquetasTipoSerie: etiquetasTipoSerie(),
      etiquetasTipoEjercicio: etiquetas.tipoEjercicio,
    }),
    mimeType: "text/csv",
    uti: "public.comma-separated-values-text",
    titulo: t("exportarHistorial.tituloCompartir"),
  };
}
