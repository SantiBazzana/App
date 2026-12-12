import type { TipoEjercicio, TipoRecord, TipoSerie } from "@app/shared";

/** Estado de un entrenamiento en el teléfono (D3). */
export type EstadoLocal = "en_curso" | "pendiente" | "sincronizado" | "rechazado";

export interface SerieLocal {
  id: string;
  numero: number;
  tipoSerie: TipoSerie;
  pesoKg: number | null;
  reps: number | null;
  duracionS: number | null;
  distanciaM: number | null;
  rpe: number | null;
  rir: number | null;
  completada: boolean;
  completadaEn: string | null;
}

export interface EjercicioLocal {
  id: string;
  ejercicioId: string;
  tipoEjercicio: TipoEjercicio;
  orden: number;
  grupoSuperserie: number | null;
  nota: string | null;
  descansoS: number | null;
  /** Sin las series quitadas. */
  series: SerieLocal[];
}

export interface RecordNuevo {
  ejercicioId: string;
  tipoRecord: TipoRecord;
  valor: number;
  serieId: string;
}

export interface EntrenamientoLocal {
  id: string;
  rutinaId: string | null;
  sedeId: string | null;
  titulo: string;
  notas: string | null;
  inicio: string;
  fin: string | null;
  pesoCorporalKg: number | null;
  visibleEntrenador: boolean;
  fotoLocal: string | null;
  fotoPath: string | null;
  version: number;
  versionSincronizada: number;
  borrado: boolean;
  estado: EstadoLocal;
  errorCodigo: string | null;
  recordsNuevos: RecordNuevo[];
  /** Claves de los logros que dio el servidor al sincronizarlo (C-41). */
  logrosNuevos: string[];
  ejercicios: EjercicioLocal[];
}

/** Lo hecho en una posición de serie la última vez (RN-EN-02). */
export interface SerieAnterior {
  numero: number;
  tipoSerie: TipoSerie;
  pesoKg: number | null;
  reps: number | null;
  duracionS: number | null;
  distanciaM: number | null;
  rpe: number | null;
  rir: number | null;
}
