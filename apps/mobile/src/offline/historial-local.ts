import type { FilaHistorial } from "@app/shared";
import { texto, type Consultas } from "./base/base-local";
import type { Contexto } from "./contexto";
import { leerConConsultas } from "./lectura";

/**
 * Historial para exportar en CSV con lo que hay en el teléfono (C-19, design D2): las series
 * completadas de los entrenamientos terminados del socio y la cadena activos, en la misma forma que
 * devuelve `series_para_exportar`. El nombre del ejercicio sale del caché del catálogo; si no está,
 * queda vacío.
 */

type Duenio = Pick<Contexto, "usuarioId" | "gimnasioId">;

export type FilaDeExportacion = FilaHistorial & { entrenamientoId: string };

export interface HistorialLocal {
  filas: FilaDeExportacion[];
  /** Borrados en el teléfono: no entran aunque el servidor todavía los tenga. */
  borrados: string[];
  /** Pendientes o rechazados: lo del teléfono reemplaza a lo del servidor. */
  pendientes: string[];
}

export async function seriesLocalesParaExportar(
  tx: Consultas,
  ctx: Duenio,
  nombres: ReadonlyMap<string, string>,
): Promise<HistorialLocal> {
  const ids = await tx.consultar(
    `select id, borrado from entrenamiento_local
      where usuario_id = ? and gimnasio_id = ? and estado <> 'en_curso' and fin is not null
      order by inicio`,
    [ctx.usuarioId, ctx.gimnasioId],
  );
  const historial: HistorialLocal = { filas: [], borrados: [], pendientes: [] };
  for (const f of ids) {
    const id = texto(f, "id");
    if (f["borrado"] === 1) {
      historial.borrados.push(id);
      continue;
    }
    const e = await leerConConsultas(tx, ctx, id);
    if (e.estado !== "sincronizado") historial.pendientes.push(id);
    for (const x of e.ejercicios) {
      for (const s of x.series) {
        if (!s.completada) continue;
        historial.filas.push({
          entrenamientoId: e.id,
          inicio: e.inicio,
          titulo: e.titulo,
          ejercicioNombre: nombres.get(x.ejercicioId) ?? null,
          tipoEjercicio: x.tipoEjercicio,
          numero: s.numero,
          tipoSerie: s.tipoSerie,
          pesoKg: s.pesoKg,
          reps: s.reps,
          duracionS: s.duracionS,
          distanciaM: s.distanciaM,
          rpe: s.rpe,
          rir: s.rir,
        });
      }
    }
  }
  return historial;
}

/**
 * Servidor + teléfono sin duplicar por entrenamiento (mismo criterio que `combinarEntrenamientos` de
 * C-18): lo borrado en el teléfono no entra; lo pendiente del teléfono reemplaza todas las series del
 * servidor de ese entrenamiento; lo que solo está en el teléfono se agrega. Ordenado por inicio,
 * conservando el orden de las series dentro de cada entrenamiento.
 */
export function combinarHistorial(servidor: readonly FilaDeExportacion[], locales: HistorialLocal): FilaDeExportacion[] {
  const borrados = new Set(locales.borrados);
  const pendientes = new Set(locales.pendientes);
  const porEntrenamiento = new Map<string, FilaDeExportacion[]>();
  const agregar = (destino: Map<string, FilaDeExportacion[]>, f: FilaDeExportacion) =>
    destino.set(f.entrenamientoId, [...(destino.get(f.entrenamientoId) ?? []), f]);

  for (const f of servidor) if (!borrados.has(f.entrenamientoId) && !pendientes.has(f.entrenamientoId)) agregar(porEntrenamiento, f);
  const soloLocales = new Map<string, FilaDeExportacion[]>();
  for (const f of locales.filas) {
    if (borrados.has(f.entrenamientoId)) continue;
    if (pendientes.has(f.entrenamientoId) || !porEntrenamiento.has(f.entrenamientoId)) agregar(soloLocales, f);
  }
  for (const [id, filas] of soloLocales) porEntrenamiento.set(id, filas);

  return [...porEntrenamiento.values()]
    .sort((a, b) => Date.parse(a[0]!.inicio) - Date.parse(b[0]!.inicio))
    .flat();
}
