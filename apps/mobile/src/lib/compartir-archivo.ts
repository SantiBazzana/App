import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Un archivo para compartir con la hoja del sistema (C-19, design D4; C-32, design D2). */
export interface ArchivoParaCompartir {
  nombre: string;
  contenido: string | Uint8Array<ArrayBuffer>;
  mimeType: string;
  /** Tipo de iOS (Uniform Type Identifier). */
  uti: string;
  titulo: string;
  /** Para datos sensibles: la copia de la caché se borra al cerrar la hoja. */
  borrarAlTerminar?: boolean;
}

/**
 * iOS y Android: escribe el archivo en la caché (pisando el del mismo nombre) y abre la hoja de
 * compartir. `Share` de React Native no comparte archivos en Android; por eso expo-sharing.
 */
export async function compartirArchivo(archivo: ArchivoParaCompartir): Promise<void> {
  const destino = new File(Paths.cache, archivo.nombre);
  destino.create({ overwrite: true });
  try {
    await destino.write(archivo.contenido);
    await Sharing.shareAsync(destino.uri, { mimeType: archivo.mimeType, UTI: archivo.uti, dialogTitle: archivo.titulo });
  } finally {
    if (archivo.borrarAlTerminar) destino.delete();
  }
}
