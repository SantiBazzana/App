/**
 * Qué botones sociales mostrar (C-05, D4 y RN-AU-01):
 * - sin Google configurado en el cliente, ninguno (Apple solo es obligatorio cuando se ofrece Google);
 * - con Google: Google en iOS y Android, y Apple solo en iOS.
 */
export function botonesSociales(plataforma: string, tieneGoogle: boolean): { apple: boolean; google: boolean } {
  if (!tieneGoogle) return { apple: false, google: false };
  return { apple: plataforma === "ios", google: plataforma === "ios" || plataforma === "android" };
}
