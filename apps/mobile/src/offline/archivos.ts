import { Directory, File, Paths } from "expo-file-system";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { redimension } from "@/lib/ejercicios";
import type { ArchivosFoto } from "./foto";

const CALIDAD = 0.8;

/**
 * iOS y Android (D10): la foto elegida se reduce (lado mayor de 1280 px, JPEG) y se copia a
 * `documentos/fotos-entreno/`, que el sistema no borra, para no depender de la caché del selector.
 */
export const archivosDelTelefono: ArchivosFoto = {
  async guardar(origen, entrenamientoId) {
    const carpeta = new Directory(Paths.document, "fotos-entreno");
    if (!carpeta.exists) carpeta.create({ intermediates: true, idempotent: true });
    const info = await manipulateAsync(origen, []);
    const tamanio = redimension(info.width, info.height);
    const reducida = await manipulateAsync(origen, tamanio ? [{ resize: tamanio }] : [], {
      compress: CALIDAD,
      format: SaveFormat.JPEG,
    });
    const destino = new File(carpeta, `${entrenamientoId}-${Date.now()}.jpg`);
    await new File(reducida.uri).copy(destino);
    return destino.uri;
  },
  async borrar(uri) {
    const archivo = new File(uri);
    if (archivo.exists) archivo.delete();
  },
};
