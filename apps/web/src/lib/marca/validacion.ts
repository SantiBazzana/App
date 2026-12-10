/** Validaciones del logo sin dependencias de servidor: las usan el formulario (cliente) y `logo.ts`. */

export const TIPOS_DE_LOGO = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
export const MAX_BYTES_LOGO = 1024 * 1024;

export interface LogoNuevo {
  /** El archivo subido, o null para dejar el actual. */
  archivo: Blob | null;
  quitar: boolean;
}

export function extensionDeLogo(tipo: string): string | null {
  return Object.hasOwn(TIPOS_DE_LOGO, tipo) ? TIPOS_DE_LOGO[tipo as keyof typeof TIPOS_DE_LOGO] : null;
}

/** El archivo, si hay, tiene que ser PNG, JPEG o WebP de hasta 1 MB (sin SVG). */
export function logoValido(archivo: Blob | null): boolean {
  if (!archivo || archivo.size === 0) return true;
  return extensionDeLogo(archivo.type) !== null && archivo.size <= MAX_BYTES_LOGO;
}
