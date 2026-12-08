// C-25: contratos de las Edge Functions `borrar-mi-cuenta` y `exportar-mis-datos` (D8).
// Este archivo también lo importan las funciones en Deno: solo puede depender de `zod`.

import { z } from "zod";

export const PALABRA_BORRAR = "BORRAR";
export const MINUTOS_REINGRESO = 10;
/** Margen para relojes apenas adelantados del servidor de Auth. */
const MARGEN_RELOJ_MS = 60_000;

export const pedidoBorrarCuentaSchema = z
  .object({ gimnasioId: z.uuid(), confirmacion: z.literal(PALABRA_BORRAR) })
  .strict();
export type PedidoBorrarCuenta = z.infer<typeof pedidoBorrarCuentaSchema>;

export const pedidoExportarDatosSchema = z.object({ gimnasioId: z.uuid() }).strict();
export type PedidoExportarDatos = z.infer<typeof pedidoExportarDatosSchema>;

export const respuestaBorrarCuentaSchema = z.object({ ok: z.literal(true), usuarioBorrado: z.boolean() });
export type RespuestaBorrarCuenta = z.infer<typeof respuestaBorrarCuentaSchema>;

export const respuestaExportarDatosSchema = z.object({
  url: z.url(),
  venceEn: z.iso.datetime(),
  nombreArchivo: z.string().min(1),
});
export type RespuestaExportarDatos = z.infer<typeof respuestaExportarDatosSchema>;

export const CODIGOS_ERROR_TITULAR = [
  "SIN_SESION",
  "DATOS_INVALIDOS",
  "REINGRESO_NECESARIO",
  "ROL_DE_PERSONAL",
  "SIN_MEMBRESIA",
  "DEMASIADOS_PEDIDOS",
  "ERROR_INTERNO",
] as const;
export type CodigoErrorTitular = (typeof CODIGOS_ERROR_TITULAR)[number];

export const errorFuncionSchema = z.object({
  error: z.object({ codigo: z.enum(CODIGOS_ERROR_TITULAR), mensaje: z.string().optional() }),
});

/** El último ingreso con credenciales fue hace menos de `minutos` (RN de la confirmación fuerte). */
export function reingresoReciente(
  ultimoIngreso: string | null | undefined,
  ahora: Date,
  minutos: number = MINUTOS_REINGRESO,
): boolean {
  if (!ultimoIngreso) return false;
  const instante = Date.parse(ultimoIngreso);
  if (Number.isNaN(instante)) return false;
  const diferencia = ahora.getTime() - instante;
  return diferencia >= -MARGEN_RELOJ_MS && diferencia <= minutos * 60_000;
}
