import { z } from "zod";

/** Las URLs firmadas de las fotos de comida viven 10 minutos como máximo (RN-PV-03, C-27 D6). */
export const URL_FIRMADA_FOTO_COMIDA_SEGUNDOS = 600;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Ruta de la foto en el bucket `fotos-comida`: `<persona>/<cadena>/<foto>.jpg`. Es la misma que
 * arma la base en `foto_comida.storage_path`; el teléfono no la elige.
 */
export function rutaFotoComida(usuarioId: string, gimnasioId: string, fotoId: string): string {
  for (const [nombre, valor] of [["usuario", usuarioId], ["cadena", gimnasioId], ["foto", fotoId]] as const) {
    if (!UUID.test(valor)) {
      throw new Error(`rutaFotoComida: el ${nombre} no es un uuid`);
    }
  }
  return `${usuarioId}/${gimnasioId}/${fotoId}.jpg`.toLowerCase();
}

/** Lo que devuelve la RPC `mi_cuota_ia`: cuántos análisis le quedan hoy al socio en la cadena. */
export const cuotaIaSchema = z.strictObject({
  habilitada: z.boolean(),
  tope: z.number().int().nonnegative(),
  usados: z.number().int().nonnegative(),
  restantes: z.number().int().nonnegative(),
});
export type CuotaIa = z.infer<typeof cuotaIaSchema>;

/** Códigos con que `reservar_analisis_ia` rechaza un pedido (los usa la Edge Function de C-28). */
export const CODIGOS_RESERVA_IA = [
  "FOTO_AJENA",
  "CADENA_INACTIVA",
  "IA_DESHABILITADA",
  "SIN_CONSENTIMIENTO",
  "CUOTA_AGOTADA",
] as const;
export type CodigoReservaIa = (typeof CODIGOS_RESERVA_IA)[number];
