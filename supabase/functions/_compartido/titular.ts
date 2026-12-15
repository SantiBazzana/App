// C-25: lectura validada del resumen de la base para borrar o exportar.

import { z } from "zod";
import type { ClienteServicio } from "./clientes.ts";

const resumenSchema = z.object({
  personal: z.boolean(),
  tieneDatos: z.boolean(),
  otrasCadenas: z.number().int().min(0),
  fotos: z.array(z.string().min(1)),
  // C-27: rutas de las fotos de comida en el bucket `fotos-comida`.
  fotosComida: z.array(z.string().min(1)),
  // C-34: rutas de las fotos de progreso en el bucket `fotos-progreso`.
  fotosProgreso: z.array(z.string().min(1)),
});
export type ResumenTitular = z.infer<typeof resumenSchema>;

export async function leerResumen(
  servicio: ClienteServicio,
  usuarioId: string,
  gimnasioId: string,
): Promise<ResumenTitular> {
  const { data, error } = await servicio.rpc("resumen_borrado_titular", {
    p_usuario: usuarioId,
    p_gimnasio: gimnasioId,
  });
  if (error) throw error;
  return resumenSchema.parse(data);
}
