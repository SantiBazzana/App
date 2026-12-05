import {
  distribucionMuscular,
  MUSCULOS,
  musculoSchema,
  rachaSemanal,
  semanaLocal,
  tipoEjercicioSchema,
  tipoRecordSchema,
  tipoSerieSchema,
  type EjercicioParaMetricas,
  type EntrenamientoParaProgreso,
  type Musculo,
  type TipoRecord,
} from "@app/shared";
import { z } from "zod";
import type { EntrenamientosLocales, SesionLocalDeEjercicio } from "@/offline/progreso-local";
import { supabase } from "./supabase";

/** Progreso del socio (C-18, design D2 y D3): lectura del servidor, mezcla con el teléfono y derivados. */

// ---------------------------------------------------------------------------------------------
// Servidor (validado con Zod: regla dura 5)
// ---------------------------------------------------------------------------------------------

const numeroSchema = z.coerce.number();

const filaEntrenamientoSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  inicio: z.string(),
  fin: z.string(),
  duracion_s: numeroSchema,
  volumen_kg: numeroSchema,
  reps: numeroSchema,
  series: numeroSchema,
  ejercicios: z.array(z.object({ ejercicioId: z.string(), series: numeroSchema })),
});

export function entrenamientosDesdeServidor(filas: unknown): EntrenamientoParaProgreso[] {
  return z.array(filaEntrenamientoSchema).parse(filas).map((f) => ({
    id: f.id,
    titulo: f.titulo,
    inicio: f.inicio,
    fin: f.fin,
    duracionS: f.duracion_s,
    volumenKg: f.volumen_kg,
    reps: f.reps,
    series: f.series,
    ejercicios: f.ejercicios,
  }));
}

const nulo = z.number().nullable().optional().transform((v) => v ?? null);
const filaSesionSchema = z.object({
  entrenamiento_id: z.string(),
  inicio: z.string(),
  tipo_ejercicio: tipoEjercicioSchema,
  peso_corporal_kg: z.coerce.number().nullable(),
  series: z.array(z.object({ tipoSerie: tipoSerieSchema, pesoKg: nulo, reps: nulo, duracionS: nulo, distanciaM: nulo })),
});

export function sesionesDesdeServidor(filas: unknown): SesionLocalDeEjercicio[] {
  return z.array(filaSesionSchema).parse(filas).map((f) => ({
    entrenamientoId: f.entrenamiento_id,
    inicio: f.inicio,
    tipo: f.tipo_ejercicio,
    pesoCorporalKg: f.peso_corporal_kg,
    // El servidor solo devuelve las series que cuentan: están completadas.
    series: f.series.map((s) => ({ ...s, completada: true })),
  }));
}

export interface RecordConFecha {
  tipo: TipoRecord;
  valor: number;
  logradoEn: string;
  pesoKg: number | null;
  reps: number | null;
}

const filaRecordSchema = z.object({
  tipo_record: tipoRecordSchema,
  valor: numeroSchema,
  logrado_en: z.string(),
  serie: z.object({ peso_kg: z.coerce.number().nullable(), reps: z.number().nullable() }).nullable(),
});

export function recordsDesdeServidor(filas: unknown): RecordConFecha[] {
  return z.array(filaRecordSchema).parse(filas).map((f) => ({
    tipo: f.tipo_record,
    valor: f.valor,
    logradoEn: f.logrado_en,
    pesoKg: f.serie?.peso_kg ?? null,
    reps: f.serie?.reps ?? null,
  }));
}

export async function traerEntrenamientos(gimnasioId: string): Promise<EntrenamientoParaProgreso[]> {
  const { data, error } = await supabase.rpc("entrenamientos_para_progreso", { p_gimnasio: gimnasioId });
  if (error) throw error;
  return entrenamientosDesdeServidor(data);
}

export async function traerSesionesDeEjercicio(gimnasioId: string, ejercicioId: string): Promise<SesionLocalDeEjercicio[]> {
  const { data, error } = await supabase.rpc("series_de_ejercicio", { p_gimnasio: gimnasioId, p_ejercicio: ejercicioId });
  if (error) throw error;
  return sesionesDesdeServidor(data);
}

/** Récords con fecha del ejercicio (RN-PR-02): el RLS de C-14 deja leer solo los propios. */
export async function traerRecords(gimnasioId: string, usuarioId: string, ejercicioId: string): Promise<RecordConFecha[]> {
  const { data, error } = await supabase
    .from("record_personal")
    .select("tipo_record, valor, logrado_en, serie:serie_registrada(peso_kg, reps)")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .eq("ejercicio_id", ejercicioId);
  if (error) throw error;
  return recordsDesdeServidor(data);
}

export interface MusculosDeEjercicio {
  nombre?: string;
  mediaPath?: string | null;
  musculoPrimario: Musculo;
  musculosSecundarios: readonly Musculo[];
}

const filaInfoSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  media_path: z.string().nullable(),
  musculo_primario: musculoSchema,
  musculos_secundarios: z.array(musculoSchema),
});

/** Nombre y músculos de los ejercicios entrenados (incluidos los borrados: el historial no se rompe). */
export async function traerInfoEjercicios(ids: readonly string[]): Promise<Map<string, MusculosDeEjercicio>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase
    .from("ejercicio")
    .select("id, nombre, media_path, musculo_primario, musculos_secundarios")
    .in("id", [...ids]);
  if (error) throw error;
  return new Map(
    z
      .array(filaInfoSchema)
      .parse(data)
      .map((f) => [f.id, { nombre: f.nombre, mediaPath: f.media_path, musculoPrimario: f.musculo_primario, musculosSecundarios: f.musculos_secundarios }]),
  );
}

// ---------------------------------------------------------------------------------------------
// Mezcla (D3)
// ---------------------------------------------------------------------------------------------

/**
 * Servidor + teléfono sin duplicar por id. Lo pendiente o rechazado del teléfono gana (es más nuevo);
 * lo borrado en el teléfono no se muestra. Sin servidor (null), solo lo del teléfono.
 */
export function combinarEntrenamientos(
  servidor: readonly EntrenamientoParaProgreso[] | null,
  locales: EntrenamientosLocales,
): EntrenamientoParaProgreso[] {
  const borrados = new Set(locales.borrados);
  const porId = new Map<string, EntrenamientoParaProgreso>();
  for (const e of servidor ?? []) if (!borrados.has(e.id)) porId.set(e.id, e);
  for (const { estado, ...e } of locales.entrenamientos) {
    if (borrados.has(e.id)) continue;
    if (estado !== "sincronizado" || !porId.has(e.id)) porId.set(e.id, e);
  }
  return [...porId.values()].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
}

/** Sesiones de un ejercicio: igual que los entrenamientos, sin duplicar por id de entrenamiento. */
export function combinarSesiones(
  servidor: readonly SesionLocalDeEjercicio[] | null,
  locales: readonly SesionLocalDeEjercicio[],
  pendientes: ReadonlySet<string>,
  borrados: ReadonlySet<string>,
): SesionLocalDeEjercicio[] {
  const porId = new Map<string, SesionLocalDeEjercicio>();
  for (const s of servidor ?? []) if (!borrados.has(s.entrenamientoId)) porId.set(s.entrenamientoId, s);
  for (const s of locales) if (pendientes.has(s.entrenamientoId) || !porId.has(s.entrenamientoId)) porId.set(s.entrenamientoId, s);
  return [...porId.values()].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
}

// ---------------------------------------------------------------------------------------------
// Derivados para las pantallas
// ---------------------------------------------------------------------------------------------

export interface EstaSemana {
  entrenamientos: number;
  racha: number;
  volumenKg: number;
}

export function estaSemana(entrenamientos: readonly EntrenamientoParaProgreso[], ahora: Date, zona: string): EstaSemana {
  const actual = semanaLocal(ahora, zona);
  const deLaSemana = entrenamientos.filter((e) => semanaLocal(new Date(e.inicio), zona) === actual);
  return {
    entrenamientos: deLaSemana.length,
    racha: rachaSemanal(entrenamientos.map((e) => new Date(e.inicio)), ahora, zona),
    volumenKg: deLaSemana.reduce((n, e) => n + e.volumenKg, 0),
  };
}

export interface EjercicioEntrenado {
  ejercicioId: string;
  ultimaVez: string;
  sesiones: number;
}

export function ejerciciosEntrenados(entrenamientos: readonly EntrenamientoParaProgreso[]): EjercicioEntrenado[] {
  const porId = new Map<string, EjercicioEntrenado>();
  for (const e of entrenamientos) {
    for (const { ejercicioId } of e.ejercicios) {
      const previo = porId.get(ejercicioId);
      if (!previo) porId.set(ejercicioId, { ejercicioId, ultimaVez: e.inicio, sesiones: 1 });
      else {
        previo.sesiones += 1;
        if (Date.parse(e.inicio) > Date.parse(previo.ultimaVez)) previo.ultimaVez = e.inicio;
      }
    }
  }
  return [...porId.values()].sort((a, b) => Date.parse(b.ultimaVez) - Date.parse(a.ultimaVez));
}

export interface SeriesDeMusculo {
  musculo: Musculo;
  series: number;
}

/**
 * Series por músculo de una semana local (`desplazamiento` 0 = la actual, −1 = la anterior), con la
 * regla de packages/shared (1 por primario, 0,5 por secundario). De más a menos; en empate, por orden
 * del catálogo de músculos.
 */
export function musculosDeLaSemana(
  entrenamientos: readonly EntrenamientoParaProgreso[],
  musculos: ReadonlyMap<string, MusculosDeEjercicio>,
  ahora: Date,
  zona: string,
  desplazamiento: number,
): SeriesDeMusculo[] {
  const semana = semanaLocal(ahora, zona) + desplazamiento;
  const ejercicios: EjercicioParaMetricas[] = [];
  for (const e of entrenamientos) {
    if (semanaLocal(new Date(e.inicio), zona) !== semana) continue;
    for (const x of e.ejercicios) {
      const info = musculos.get(x.ejercicioId);
      if (!info) continue;
      // El servidor manda la cantidad de series que cuentan: se arman como series completadas.
      const series = Array.from({ length: x.series }, () => ({ tipoSerie: "normal" as const, completada: true }));
      ejercicios.push({ tipo: "peso_reps", musculoPrimario: info.musculoPrimario, musculosSecundarios: info.musculosSecundarios, series });
    }
  }
  const distribucion = distribucionMuscular(ejercicios);
  return MUSCULOS.flatMap((musculo) => {
    const series = distribucion[musculo];
    return series ? [{ musculo, series }] : [];
  }).sort((a, b) => b.series - a.series);
}

/** Zona horaria del teléfono (SU-13: hora local del socio). */
export function zonaDelTelefono(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Argentina/Buenos_Aires";
}
