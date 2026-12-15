import type { ArchivoParaCompartir } from "./compartir-archivo";

export type { ArchivoParaCompartir } from "./compartir-archivo";

/** Web (desarrollo): sin hoja de compartir; se descarga el archivo con un enlace `blob:` (D4). */
export async function compartirArchivo(archivo: ArchivoParaCompartir): Promise<void> {
  const url = URL.createObjectURL(new Blob([archivo.contenido], { type: typeof archivo.contenido === "string" ? `${archivo.mimeType};charset=utf-8` : archivo.mimeType }));
  try {
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = archivo.nombre;
    enlace.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
