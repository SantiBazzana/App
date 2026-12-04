import { tipoSerieSchema } from "@app/shared";
import { z } from "zod";
import { texto, type Consultas } from "./base/base-local";
import type { Contexto } from "./contexto";
import type { EntrenamientoLocal, SerieAnterior } from "./tipos";

/**
 * "Anterior" (C-15, D11; RN-EN-02 y RN-EN-03): por ejercicio, las series de la última sesión
 * terminada que lo incluyó. Se actualiza al terminar en el teléfono y desde el servidor al abrir la
 * app con conexión. Gana siempre la sesión más reciente por `inicio`.
 */

const serieAnteriorSchema = z.object({
  numero: z.int().min(1),
  tipoSerie: tipoSerieSchema,
  pesoKg: z.number().nullable(),
  reps: z.number().nullable(),
  duracionS: z.number().nullable(),
  distanciaM: z.number().nullable(),
  rpe: z.number().nullable(),
  rir: z.number().nullable(),
});
const seriesAnterioresSchema = z.array(serieAnteriorSchema);

type Duenio = Pick<Contexto, "usuarioId" | "gimnasioId">;

export async function anteriorDe(tx: Consultas, ctx: Duenio, ejercicioId: string): Promise<SerieAnterior[]> {
  const fila = await tx.primero(
    "select series from anterior_por_ejercicio where usuario_id = ? and gimnasio_id = ? and ejercicio_id = ?",
    [ctx.usuarioId, ctx.gimnasioId, ejercicioId],
  );
  if (!fila) return [];
  try {
    const leido = seriesAnterioresSchema.safeParse(JSON.parse(texto(fila, "series")));
    return leido.success ? leido.data : [];
  } catch {
    return [];
  }
}

/** Guarda las series de una sesión si es más reciente (o igual) que la guardada. */
export async function guardarAnterior(
  tx: Consultas,
  ctx: Duenio,
  ejercicioId: string,
  entrenamientoId: string,
  inicio: string,
  series: readonly SerieAnterior[],
): Promise<void> {
  if (series.length === 0) return;
  await tx.ejecutar(
    `insert into anterior_por_ejercicio (usuario_id, gimnasio_id, ejercicio_id, entrenamiento_id, inicio, series)
     values (?, ?, ?, ?, ?, ?)
     on conflict (usuario_id, gimnasio_id, ejercicio_id) do update
       set entrenamiento_id = excluded.entrenamiento_id, inicio = excluded.inicio, series = excluded.series
     where excluded.inicio >= anterior_por_ejercicio.inicio`,
    [ctx.usuarioId, ctx.gimnasioId, ejercicioId, entrenamientoId, inicio, JSON.stringify(series)],
  );
}

const filaServidorSchema = z.object({
  ejercicio_id: z.string(),
  entrenamiento_id: z.string(),
  inicio: z.string().refine((v) => !Number.isNaN(Date.parse(v))),
  series: seriesAnterioresSchema,
});

/**
 * Al abrir la app con conexión (teléfono nuevo, reinstalación o entrenos hechos en otro
 * dispositivo): trae `ultimas_series_por_ejercicio` y guarda cada ejercicio si es más reciente que
 * lo que hay. Devuelve cuántas filas válidas recibió; las que no tienen la forma esperada se ignoran.
 */
export async function cargarAnteriorDesdeServidor(
  ctx: Pick<Contexto, "base" | "usuarioId" | "gimnasioId">,
  servidor: { ultimasSeries(gimnasioId: string): Promise<unknown> },
): Promise<number> {
  const crudo = await servidor.ultimasSeries(ctx.gimnasioId);
  const filas = (Array.isArray(crudo) ? crudo : []).flatMap((f) => {
    const r = filaServidorSchema.safeParse(f);
    return r.success ? [r.data] : [];
  });
  await ctx.base.transaccion(async (tx) => {
    for (const f of filas) {
      const inicio = new Date(Date.parse(f.inicio)).toISOString();
      await guardarAnterior(tx, ctx, f.ejercicio_id, f.entrenamiento_id, inicio, f.series);
    }
  });
  return filas.length;
}

/**
 * Al terminar en el teléfono, aunque no haya red: las series completadas que no son de
 * calentamiento, en orden y renumeradas (igual que la RPC del servidor).
 */
export async function registrarAnteriorLocal(tx: Consultas, ctx: Duenio, e: EntrenamientoLocal): Promise<void> {
  for (const ej of e.ejercicios) {
    const series: SerieAnterior[] = ej.series
      .filter((s) => s.completada && s.tipoSerie !== "calentamiento")
      .map((s, i) => ({
        numero: i + 1,
        tipoSerie: s.tipoSerie,
        pesoKg: s.pesoKg,
        reps: s.reps,
        duracionS: s.duracionS,
        distanciaM: s.distanciaM,
        rpe: s.rpe,
        rir: s.rir,
      }));
    await guardarAnterior(tx, ctx, ej.ejercicioId, e.id, e.inicio, series);
  }
}
