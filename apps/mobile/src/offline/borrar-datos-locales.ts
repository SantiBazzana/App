import { textoONulo, type BaseLocal } from "./base/base-local";
import type { ArchivosFoto } from "./foto";

/**
 * C-25 (D7): después de borrar la cuenta en la cadena, saca del teléfono todo lo de esa persona en
 * esa cadena: entrenamientos (con ejercicios, series, cola y fotos pendientes, por cascada), las
 * cachés y los archivos de fotos. Lo de otras personas que usan el mismo teléfono queda.
 */
export async function borrarDatosLocales(
  base: BaseLocal,
  archivos: Pick<ArchivosFoto, "borrar">,
  usuarioId: string,
  gimnasioId: string,
): Promise<void> {
  const fotos = await base.transaccion(async (tx) => {
    const filas = await tx.consultar(
      `select foto_local from entrenamiento_local where usuario_id = ? and gimnasio_id = ? and foto_local is not null
       union
       select f.archivo_local from foto_pendiente f join entrenamiento_local e on e.id = f.entrenamiento_id
        where e.usuario_id = ? and e.gimnasio_id = ?`,
      [usuarioId, gimnasioId, usuarioId, gimnasioId],
    );
    const dueno = [usuarioId, gimnasioId];
    await tx.ejecutar("delete from entrenamiento_local where usuario_id = ? and gimnasio_id = ?", dueno);
    await tx.ejecutar("delete from anterior_por_ejercicio where usuario_id = ? and gimnasio_id = ?", dueno);
    await tx.ejecutar("delete from cache_catalogo where usuario_id = ? and gimnasio_id = ?", dueno);
    await tx.ejecutar("delete from dieta_local where usuario_id = ? and gimnasio_id = ?", dueno);
    return filas.map((fila) => textoONulo(fila, "foto_local")).filter((uri): uri is string => Boolean(uri));
  });

  // Los archivos van después: si alguno falla, la base ya quedó limpia y no se vuelve a mostrar.
  for (const uri of fotos) {
    try {
      await archivos.borrar(uri);
    } catch {
      // Un archivo suelto en la carpeta privada de la app no se ve ni se sube.
    }
  }
}
