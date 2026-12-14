// C-52: datos de la autorización del tutor. Los usan la web (pedido, página pública y recepción) y la app.
import { z } from "zod";

export const VINCULOS_TUTOR = ["madre", "padre", "tutor"] as const;
export type VinculoTutor = (typeof VINCULOS_TUTOR)[number];

export const pedidoTutorSchema = z.object({
  gimnasioId: z.guid(),
  email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
});

export const respuestaTutorSchema = z.object({
  nombre: z.string().trim().min(3).max(120),
  vinculo: z.enum(VINCULOS_TUTOR),
  declara: z.literal(true),
});

/** El código de recepción como se muestra y se lee en voz alta: `K7QM-2XPD`. */
export function formatearCodigoTutor(codigo: string): string {
  return `${codigo.slice(0, 4)}-${codigo.slice(4)}`;
}
