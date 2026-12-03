import { numero, texto, textoONulo } from "./base/base-local";
import { isoAhora, type Contexto } from "./contexto";
import { filaPropia } from "./lectura";
import { registrarCambio } from "./sesion-local";
import { clasificarError, esperaDeReintento, type OpcionesSync, type ResultadoProceso } from "./sincronizador";

/**
 * Foto del entreno con subida diferida (C-15, D10). La foto se copia a una carpeta de la app y se
 * sube cuando hay red a `fotos-entreno/{usuario}/{entrenamiento}/{archivo}`. El entrenamiento no la
 * espera: cuando la foto sube, se guarda la ruta y el entrenamiento vuelve a la cola.
 */

/** Archivos del teléfono. En la app lo implementa `archivos.ts` (expo-file-system). */
export interface ArchivosFoto {
  /** Copia (y reduce) la foto elegida a la carpeta de la app; devuelve su URI. */
  guardar(origen: string, entrenamientoId: string): Promise<string>;
  borrar(uri: string): Promise<void>;
}

/** Ruta en el bucket. Usa el nombre del archivo local: reintentar sube siempre a la misma ruta. */
export function rutaDeFotoEntreno(usuarioId: string, entrenamientoId: string, archivoLocal: string): string {
  const nombre = archivoLocal.split("/").pop() ?? `${entrenamientoId}.jpg`;
  return `${usuarioId}/${entrenamientoId}/${nombre}`;
}

export async function adjuntarFoto(ctx: Contexto, archivos: ArchivosFoto, entrenamientoId: string, origen: string): Promise<void> {
  const anterior = textoONulo(await ctx.base.transaccion((tx) => filaPropia(tx, ctx, entrenamientoId)), "foto_local");
  const local = await archivos.guardar(origen, entrenamientoId);
  await ctx.base.transaccion(async (tx) => {
    await filaPropia(tx, ctx, entrenamientoId);
    await tx.ejecutar("update entrenamiento_local set foto_local = ? where id = ?", [local, entrenamientoId]);
    await tx.ejecutar(
      `insert into foto_pendiente (entrenamiento_id, archivo_local, intentos, proximo_intento) values (?, ?, 0, ?)
       on conflict (entrenamiento_id) do update
         set archivo_local = excluded.archivo_local, intentos = 0, proximo_intento = excluded.proximo_intento`,
      [entrenamientoId, local, isoAhora(ctx)],
    );
  });
  if (anterior && anterior !== local) await archivos.borrar(anterior);
}

export async function quitarFoto(ctx: Contexto, archivos: ArchivosFoto, entrenamientoId: string): Promise<void> {
  const local = await ctx.base.transaccion(async (tx) => {
    const fila = await filaPropia(tx, ctx, entrenamientoId);
    await tx.ejecutar("delete from foto_pendiente where entrenamiento_id = ?", [entrenamientoId]);
    await tx.ejecutar("update entrenamiento_local set foto_local = null, foto_path = null where id = ?", [entrenamientoId]);
    // El archivo viejo del bucket queda: limpiar huérfanos de Storage es un pendiente aparte (D10).
    if (textoONulo(fila, "foto_path")) await registrarCambio(tx, ctx, fila);
    return textoONulo(fila, "foto_local");
  });
  if (local) await archivos.borrar(local);
}

/** Sube las fotos pendientes del socio cuya espera venció. */
export async function procesarFotos(ctx: Contexto, opciones: OpcionesSync): Promise<ResultadoProceso> {
  const azar = opciones.azar ?? Math.random;
  let enviados = 0;
  const vencidas = await ctx.base.consultar(
    `select f.entrenamiento_id, f.archivo_local, f.intentos from foto_pendiente f
       join entrenamiento_local e on e.id = f.entrenamiento_id
      where e.usuario_id = ? and e.gimnasio_id = ? and f.proximo_intento <= ?
      order by f.proximo_intento`,
    [ctx.usuarioId, ctx.gimnasioId, isoAhora(ctx)],
  );
  for (const v of vencidas) {
    if (!(await opciones.hayRed())) break;
    const id = texto(v, "entrenamiento_id");
    const archivo = texto(v, "archivo_local");
    const ruta = rutaDeFotoEntreno(ctx.usuarioId, id, archivo);
    try {
      await opciones.servidor.subirFoto(ruta, archivo);
      enviados++;
      await ctx.base.transaccion(async (tx) => {
        // Si mientras subía la cambiaron o la quitaron, esta subida no corresponde.
        const sigue = await tx.primero("select 1 from foto_pendiente where entrenamiento_id = ? and archivo_local = ?", [id, archivo]);
        if (!sigue) return;
        await tx.ejecutar("delete from foto_pendiente where entrenamiento_id = ?", [id]);
        await tx.ejecutar("update entrenamiento_local set foto_path = ? where id = ?", [ruta, id]);
        await registrarCambio(tx, ctx, await filaPropia(tx, ctx, id));
      });
    } catch (error) {
      const c = clasificarError(error);
      const intentos = numero(v, "intentos");
      const espera = c.tipo === "transitorio" ? esperaDeReintento(intentos, azar) : esperaDeReintento(intentos + 4, azar);
      await ctx.base.ejecutar("update foto_pendiente set intentos = ?, proximo_intento = ? where entrenamiento_id = ?", [
        intentos + 1,
        new Date(ctx.ahora().getTime() + espera).toISOString(),
        id,
      ]);
    }
  }
  const proximo = await ctx.base.primero(
    `select min(f.proximo_intento) as proximo from foto_pendiente f join entrenamiento_local e on e.id = f.entrenamiento_id
      where e.usuario_id = ? and e.gimnasio_id = ?`,
    [ctx.usuarioId, ctx.gimnasioId],
  );
  return { enviados, proximoIntento: proximo ? textoONulo(proximo, "proximo") : null };
}
