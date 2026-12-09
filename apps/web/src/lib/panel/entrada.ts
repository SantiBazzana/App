import type { RolDeStaff } from "./secciones";

/** Cookie con la última cadena abierta (design D5). */
export const COOKIE_CADENA = "panel_cadena";

/** Una cadena donde la persona es staff activo (para la entrada y el selector). */
export interface CadenaDelStaff {
  id: string;
  slug: string;
  nombre: string;
  roles: RolDeStaff[];
  colorAcento: string | null;
}

export type DestinoDeEntrada =
  | { tipo: "cadena"; slug: string }
  | { tipo: "selector"; cadenas: CadenaDelStaff[] }
  | { tipo: "sin-acceso" }
  | { tipo: "plataforma" };

/**
 * A dónde lleva `/panel` (design D1). La cadena recordada (cookie) solo elige entre las cadenas
 * donde la persona sigue siendo staff: nunca da acceso.
 */
export function destinoDeEntrada(entrada: {
  cadenas: CadenaDelStaff[];
  recordada: string | null;
  esSuperadmin: boolean;
}): DestinoDeEntrada {
  const { cadenas, recordada, esSuperadmin } = entrada;
  if (cadenas.length === 0) return esSuperadmin ? { tipo: "plataforma" } : { tipo: "sin-acceso" };
  const [unica] = cadenas;
  if (cadenas.length === 1 && unica) return { tipo: "cadena", slug: unica.slug };
  const elegida = cadenas.find((c) => c.slug === recordada);
  return elegida ? { tipo: "cadena", slug: elegida.slug } : { tipo: "selector", cadenas };
}
