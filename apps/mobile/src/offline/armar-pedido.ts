import { entrenamientoSyncSchema, type EntrenamientoSync } from "@app/shared";
import { texto, type Consultas } from "./base/base-local";
import { ErrorOffline, type Contexto } from "./contexto";
import { filaPropia, leerConConsultas, seriesBorradas } from "./lectura";

/**
 * Filas locales → pedido de `sync_entrenamiento` (C-14 D3), validado con el esquema de
 * `packages/shared`. Va el entrenamiento completo, con las series quitadas marcadas como borradas
 * para que el servidor no las reviva (SU-04). Unidades canónicas: kg, segundos y metros.
 */
export async function armarPedido(
  tx: Consultas,
  ctx: Pick<Contexto, "usuarioId" | "gimnasioId">,
  id: string,
): Promise<EntrenamientoSync> {
  const fila = await filaPropia(tx, ctx, id);
  const e = await leerConConsultas(tx, ctx, id, { conBorradas: true });
  const borradas = await seriesBorradas(tx, id);
  const resultado = entrenamientoSyncSchema.safeParse({
    id: e.id,
    gimnasioId: ctx.gimnasioId,
    version: e.version,
    dispositivoId: texto(fila, "dispositivo_id"),
    rutinaId: e.rutinaId,
    sedeId: e.sedeId,
    titulo: e.titulo,
    notas: e.notas,
    inicio: e.inicio,
    fin: e.fin,
    pesoCorporalKg: e.pesoCorporalKg,
    visibleEntrenador: e.visibleEntrenador,
    fotoPath: e.fotoPath,
    borrado: e.borrado,
    ejercicios: e.ejercicios.map((ej) => ({
      id: ej.id,
      ejercicioId: ej.ejercicioId,
      tipoEjercicio: ej.tipoEjercicio,
      orden: ej.orden,
      grupoSuperserie: ej.grupoSuperserie,
      nota: ej.nota,
      descansoS: ej.descansoS,
      series: ej.series.map((s) => ({ ...s, borrada: borradas.get(ej.id)?.has(s.id) ?? false })),
    })),
  });
  if (!resultado.success) throw new ErrorOffline("DATOS_INVALIDOS");
  return resultado.data;
}
