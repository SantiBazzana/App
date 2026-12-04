import { tipoDeRutina, type DetalleRutina, type ResumenRutina } from "@/lib/rutinas";
import { numero, type BaseLocal } from "./base/base-local";
import { reemplazarRutinas } from "./cache-catalogo";
import type { Contexto } from "./contexto";

/** Los entrenamientos ya sincronizados se conservan en el teléfono 90 días (design, Risks). */
export const DIAS_CONSERVADOS = 90;

/**
 * Borra del teléfono los entrenamientos sincronizados más viejos que 90 días, de cualquier socio.
 * Nunca los pendientes ni los rechazados: todavía no están en el servidor. Devuelve cuántos borró.
 */
export async function limpiarViejos(base: BaseLocal, ahora: Date): Promise<number> {
  const limite = new Date(ahora.getTime() - DIAS_CONSERVADOS * 24 * 3600_000).toISOString();
  return base.transaccion(async (tx) => {
    const fila = await tx.primero(
      "select count(*) as n from entrenamiento_local where estado = 'sincronizado' and coalesce(fin, inicio) < ?",
      [limite],
    );
    await tx.ejecutar("delete from entrenamiento_local where estado = 'sincronizado' and coalesce(fin, inicio) < ?", [limite]);
    return numero(fila!, "n");
  });
}

export interface FuenteDeRutinas {
  listarRutinas(gimnasioId: string): Promise<ResumenRutina[]>;
  obtenerRutinas(ids: readonly string[]): Promise<DetalleRutina[]>;
}

/** Al abrir con conexión (D12): las rutinas del socio (propias y asignadas) con sus ejercicios. */
export async function refrescarCatalogo(
  ctx: Pick<Contexto, "base" | "usuarioId" | "gimnasioId" | "ahora">,
  fuente: FuenteDeRutinas,
): Promise<void> {
  const lista = await fuente.listarRutinas(ctx.gimnasioId);
  const ids = lista
    .filter((r) => {
      const tipo = tipoDeRutina(r, ctx.usuarioId);
      return tipo === "propia" || tipo === "asignada";
    })
    .map((r) => r.id);
  await reemplazarRutinas(ctx, await fuente.obtenerRutinas(ids));
}
