import { tipoEjercicioSchema, tipoRecordSchema, tipoSerieSchema } from "@app/shared";
import { z } from "zod";
import { booleano, numero, numeroONulo, texto, textoONulo, type Consultas, type Fila } from "./base/base-local";
import { ErrorOffline, type Contexto } from "./contexto";
import type { EjercicioLocal, EntrenamientoLocal, EstadoLocal, RecordNuevo, SerieLocal } from "./tipos";

/** Lectura de las filas locales a objetos de TypeScript (D3), siempre filtrando por el dueño (D8). */

const estadoSchema = z.enum(["en_curso", "pendiente", "sincronizado", "rechazado"]);
const recordsSchema = z.array(
  z.object({ ejercicioId: z.string(), tipoRecord: tipoRecordSchema, valor: z.number(), serieId: z.string() }),
);

export const serieDesdeFila = (f: Fila): SerieLocal => ({
  id: texto(f, "id"),
  numero: numero(f, "numero"),
  tipoSerie: tipoSerieSchema.parse(texto(f, "tipo_serie")),
  pesoKg: numeroONulo(f, "peso_kg"),
  reps: numeroONulo(f, "reps"),
  duracionS: numeroONulo(f, "duracion_s"),
  distanciaM: numeroONulo(f, "distancia_m"),
  rpe: numeroONulo(f, "rpe"),
  rir: numeroONulo(f, "rir"),
  completada: booleano(f, "completada"),
  completadaEn: textoONulo(f, "completada_en"),
});

const logrosSchema = z.array(z.string());

function logrosDesdeTexto(crudo: string | null): string[] {
  if (!crudo) return [];
  try {
    const r = logrosSchema.safeParse(JSON.parse(crudo));
    return r.success ? r.data : [];
  } catch {
    return [];
  }
}

function recordsDesdeTexto(crudo: string | null): RecordNuevo[] {
  if (!crudo) return [];
  try {
    const r = recordsSchema.safeParse(JSON.parse(crudo));
    return r.success ? r.data : [];
  } catch {
    return [];
  }
}

/** Fila del entrenamiento del socio y la cadena activos, o NO_ENCONTRADO. */
export async function filaPropia(tx: Consultas, ctx: Pick<Contexto, "usuarioId" | "gimnasioId">, id: string): Promise<Fila> {
  const fila = await tx.primero("select * from entrenamiento_local where id = ? and usuario_id = ? and gimnasio_id = ?", [
    id,
    ctx.usuarioId,
    ctx.gimnasioId,
  ]);
  if (!fila) throw new ErrorOffline("NO_ENCONTRADO");
  return fila;
}

/**
 * Entrenamiento completo. Con `conBorradas`, incluye las series quitadas después de sincronizar
 * (las necesita el pedido, para que el servidor las borre).
 */
export async function leerConConsultas(
  tx: Consultas,
  ctx: Pick<Contexto, "usuarioId" | "gimnasioId">,
  id: string,
  { conBorradas = false } = {},
): Promise<EntrenamientoLocal> {
  const f = await filaPropia(tx, ctx, id);
  const ejercicios = await tx.consultar("select * from ejercicio_local where entrenamiento_id = ? order by orden, id", [id]);
  const series = await tx.consultar(
    `select s.* from serie_local s join ejercicio_local e on e.id = s.ejercicio_local_id
      where e.entrenamiento_id = ? ${conBorradas ? "" : "and s.borrada = 0"}
      order by s.numero, s.id`,
    [id],
  );
  const porEjercicio = new Map<string, SerieLocal[]>();
  for (const s of series) {
    const clave = texto(s, "ejercicio_local_id");
    porEjercicio.set(clave, [...(porEjercicio.get(clave) ?? []), serieDesdeFila(s)]);
  }
  return {
    id: texto(f, "id"),
    rutinaId: textoONulo(f, "rutina_id"),
    sedeId: textoONulo(f, "sede_id"),
    titulo: texto(f, "titulo"),
    notas: textoONulo(f, "notas"),
    inicio: texto(f, "inicio"),
    fin: textoONulo(f, "fin"),
    pesoCorporalKg: numeroONulo(f, "peso_corporal_kg"),
    visibleEntrenador: booleano(f, "visible_entrenador"),
    fotoLocal: textoONulo(f, "foto_local"),
    fotoPath: textoONulo(f, "foto_path"),
    version: numero(f, "version"),
    versionSincronizada: numero(f, "version_sincronizada"),
    borrado: booleano(f, "borrado"),
    estado: estadoSchema.parse(texto(f, "estado")) satisfies EstadoLocal,
    errorCodigo: textoONulo(f, "error_codigo"),
    recordsNuevos: recordsDesdeTexto(textoONulo(f, "records_nuevos")),
    logrosNuevos: logrosDesdeTexto(textoONulo(f, "logros_nuevos")),
    ejercicios: ejercicios.map(
      (e): EjercicioLocal => ({
        id: texto(e, "id"),
        ejercicioId: texto(e, "ejercicio_id"),
        tipoEjercicio: tipoEjercicioSchema.parse(texto(e, "tipo_ejercicio")),
        orden: numero(e, "orden"),
        grupoSuperserie: numeroONulo(e, "grupo_superserie"),
        nota: textoONulo(e, "nota"),
        descansoS: numeroONulo(e, "descanso_s"),
        series: porEjercicio.get(texto(e, "id")) ?? [],
      }),
    ),
  };
}

/** Series quitadas de un entrenamiento, por ejercicio local (para el pedido). */
export async function seriesBorradas(tx: Consultas, id: string): Promise<Map<string, Set<string>>> {
  const filas = await tx.consultar(
    `select s.id, s.ejercicio_local_id from serie_local s join ejercicio_local e on e.id = s.ejercicio_local_id
      where e.entrenamiento_id = ? and s.borrada = 1`,
    [id],
  );
  const mapa = new Map<string, Set<string>>();
  for (const f of filas) {
    const clave = texto(f, "ejercicio_local_id");
    mapa.set(clave, (mapa.get(clave) ?? new Set()).add(texto(f, "id")));
  }
  return mapa;
}
