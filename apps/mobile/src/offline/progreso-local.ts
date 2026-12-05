import { entrenamientoParaProgreso, serieCuenta, type EntrenamientoParaProgreso, type SerieParaMetricas, type TipoEjercicio } from "@app/shared";
import { texto, type Consultas } from "./base/base-local";
import type { Contexto } from "./contexto";
import { leerConConsultas } from "./lectura";
import type { EstadoLocal } from "./tipos";

/**
 * Progreso con lo que hay en el teléfono (C-18, design D3): los entrenamientos terminados del socio
 * y la cadena activos (los sincronizados de los últimos 90 días y los pendientes), con la misma forma
 * que devuelve el servidor. Los cálculos salen de packages/shared.
 */

type Duenio = Pick<Contexto, "usuarioId" | "gimnasioId">;

export interface EntrenamientoLocalDeProgreso extends EntrenamientoParaProgreso {
  estado: EstadoLocal;
}

export interface EntrenamientosLocales {
  entrenamientos: EntrenamientoLocalDeProgreso[];
  /** Borrados en el teléfono: no se muestran aunque el servidor todavía los tenga. */
  borrados: string[];
}

export async function entrenamientosLocales(tx: Consultas, ctx: Duenio): Promise<EntrenamientosLocales> {
  const filas = await tx.consultar(
    `select id, borrado from entrenamiento_local
      where usuario_id = ? and gimnasio_id = ? and estado <> 'en_curso' and fin is not null
      order by inicio`,
    [ctx.usuarioId, ctx.gimnasioId],
  );
  const entrenamientos: EntrenamientoLocalDeProgreso[] = [];
  const borrados: string[] = [];
  for (const f of filas) {
    const id = texto(f, "id");
    if (f["borrado"] === 1) {
      borrados.push(id);
      continue;
    }
    const e = await leerConConsultas(tx, ctx, id);
    const base = entrenamientoParaProgreso({
      id: e.id,
      titulo: e.titulo,
      inicio: e.inicio,
      fin: e.fin!,
      pesoCorporalKg: e.pesoCorporalKg,
      ejercicios: e.ejercicios.map((x) => ({ ejercicioId: x.ejercicioId, tipo: x.tipoEjercicio, series: x.series })),
    });
    entrenamientos.push({ ...base, estado: e.estado });
  }
  return { entrenamientos, borrados };
}

export interface SesionLocalDeEjercicio {
  entrenamientoId: string;
  inicio: string;
  tipo: TipoEjercicio;
  pesoCorporalKg: number | null;
  series: SerieParaMetricas[];
}

/** Sesiones terminadas y no borradas que incluyen el ejercicio, con sus series que cuentan. */
export async function seriesLocalesDeEjercicio(tx: Consultas, ctx: Duenio, ejercicioId: string): Promise<SesionLocalDeEjercicio[]> {
  const filas = await tx.consultar(
    `select distinct e.id, e.inicio from entrenamiento_local e join ejercicio_local j on j.entrenamiento_id = e.id
      where e.usuario_id = ? and e.gimnasio_id = ? and e.estado <> 'en_curso' and e.fin is not null and e.borrado = 0
        and j.ejercicio_id = ?
      order by e.inicio`,
    [ctx.usuarioId, ctx.gimnasioId, ejercicioId],
  );
  const sesiones: SesionLocalDeEjercicio[] = [];
  for (const f of filas) {
    const e = await leerConConsultas(tx, ctx, texto(f, "id"));
    for (const x of e.ejercicios) {
      if (x.ejercicioId !== ejercicioId) continue;
      const series = x.series.filter(serieCuenta).map(({ tipoSerie, completada, pesoKg, reps, duracionS, distanciaM }) => ({
        tipoSerie,
        completada,
        pesoKg,
        reps,
        duracionS,
        distanciaM,
      }));
      if (series.length) sesiones.push({ entrenamientoId: e.id, inicio: e.inicio, tipo: x.tipoEjercicio, pesoCorporalKg: e.pesoCorporalKg, series });
    }
  }
  return sesiones;
}
