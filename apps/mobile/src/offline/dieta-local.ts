import { miDietaSchema, type MiDieta } from "@app/shared";

import { texto, type BaseLocal } from "./base/base-local";
import { isoAhora, type Contexto } from "./contexto";

/**
 * C-55 (D13): copia de la última dieta publicada, por persona y cadena, para verla sin conexión.
 * Se borra al cerrar sesión y al borrar la cuenta.
 */

type Duenio = Pick<Contexto, "base" | "usuarioId" | "gimnasioId" | "ahora">;

export interface DietaGuardada {
  dieta: MiDieta;
  actualizadaEn: string;
}

export async function guardarDietaLocal(ctx: Duenio, dieta: MiDieta): Promise<void> {
  const duenio = [ctx.usuarioId, ctx.gimnasioId];
  if (!dieta.dieta) {
    await ctx.base.ejecutar("delete from dieta_local where usuario_id = ? and gimnasio_id = ?", duenio);
    return;
  }
  await ctx.base.ejecutar(
    `insert into dieta_local (usuario_id, gimnasio_id, datos, actualizado_en) values (?, ?, ?, ?)
     on conflict (usuario_id, gimnasio_id) do update set datos = excluded.datos, actualizado_en = excluded.actualizado_en`,
    [...duenio, JSON.stringify(dieta), isoAhora(ctx)],
  );
}

export async function dietaGuardada(ctx: Duenio): Promise<DietaGuardada | null> {
  const fila = await ctx.base.primero("select datos, actualizado_en from dieta_local where usuario_id = ? and gimnasio_id = ?", [
    ctx.usuarioId,
    ctx.gimnasioId,
  ]);
  if (!fila) return null;
  try {
    const r = miDietaSchema.safeParse(JSON.parse(texto(fila, "datos")));
    return r.success ? { dieta: r.data, actualizadaEn: texto(fila, "actualizado_en") } : null;
  } catch {
    return null;
  }
}

/** Al quedar sin sesión no tiene que quedar la dieta de nadie en el teléfono. */
export async function borrarDietas(base: BaseLocal): Promise<void> {
  await base.ejecutar("delete from dieta_local");
}
