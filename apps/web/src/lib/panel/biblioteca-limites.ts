/**
 * Límites de la Biblioteca (C-38, design D3) sin dependencias de servidor: los usan el servicio y los
 * formularios del navegador, así la validación previa y la definitiva no se separan.
 */

export const MAX_EJERCICIOS_POR_MAQUINA = 20;
export const MAX_BYTES_FOTO = 2 * 1024 * 1024;
export const TIPOS_DE_FOTO = ["image/png", "image/jpeg", "image/webp"] as const;

const EXTENSIONES: Readonly<Record<string, string>> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export function extensionDeFoto(tipo: string): string | null {
  return EXTENSIONES[tipo] ?? null;
}

export const fotoValida = (archivo: { type: string; size: number }) => extensionDeFoto(archivo.type) !== null && archivo.size <= MAX_BYTES_FOTO;
