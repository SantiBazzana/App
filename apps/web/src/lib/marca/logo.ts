import { aplicarMarca, tokensOscuro } from "@app/ui-tokens";
import { error, type Supabase } from "@/lib/invitaciones/nucleo";
import { extensionDeLogo, MAX_BYTES_LOGO, type LogoNuevo } from "./validacion";

/**
 * Logo y color de una cadena, compartido por la plataforma (C-08) y el panel (C-37, design D5–D6).
 * El bucket `marcas` es público; sus políticas dejan escribir al superadmin y al Jefe de la cadena,
 * solo dentro de `<gimnasio_id>/`.
 */

export { extensionDeLogo, logoValido, MAX_BYTES_LOGO, TIPOS_DE_LOGO, type LogoNuevo } from "./validacion";
const HEX = /^#[0-9a-f]{6}$/;

/**
 * Color de acento normalizado ("" = sin color, vuelve el de la plataforma). Lanza `COLOR_INVALIDO` si
 * no es un hex de 6 dígitos y `CONTRASTE_INSUFICIENTE` si ni el texto negro ni el blanco se leen encima.
 */
export function colorDeAcento(valor: string): string {
  const color = valor.trim().toLowerCase();
  if (color === "") return "";
  if (!HEX.test(color)) throw error("COLOR_INVALIDO");
  const marca = aplicarMarca(tokensOscuro, color, "oscuro");
  if (!marca.ok) throw error("COLOR_INVALIDO");
  if (!marca.valor.contrasteSuficiente) throw error("CONTRASTE_INSUFICIENTE");
  return color;
}

export interface LogoResuelto {
  /** Ruta que queda guardada (null = sin logo). */
  ruta: string | null;
  /** Ruta subida en este pedido (para borrarla si algo falla después). */
  subida: string | null;
}

/** Sube el logo nuevo (si hay) y devuelve la ruta a guardar. No borra el anterior: ver `limpiarLogo`. */
export async function resolverLogo(
  supabase: Supabase,
  gimnasioId: string,
  logo: LogoNuevo,
  rutaActual: string | null,
): Promise<LogoResuelto> {
  if (!logo.archivo || logo.archivo.size === 0) return { ruta: logo.quitar ? null : rutaActual, subida: null };
  const extension = extensionDeLogo(logo.archivo.type);
  if (!extension || logo.archivo.size > MAX_BYTES_LOGO) throw error("LOGO_INVALIDO");
  const ruta = `${gimnasioId}/logo-${Date.now()}.${extension}`;
  const subida = await supabase.storage.from("marcas").upload(ruta, logo.archivo, { contentType: logo.archivo.type, upsert: false });
  if (subida.error) throw error(subida.error.message.includes("row-level security") ? "SIN_PERMISO" : "LOGO_INVALIDO", subida.error.message);
  return { ruta, subida: ruta };
}

/** Borra un archivo del bucket sin hacer fallar la acción (un huérfano de menos de 1 MB no se ve). */
export async function limpiarLogo(supabase: Supabase, ruta: string | null): Promise<void> {
  if (!ruta) return;
  const r = await supabase.storage.from("marcas").remove([ruta]);
  if (r.error) console.error(`[marca] no se pudo borrar ${ruta}: ${r.error.message}`);
}
