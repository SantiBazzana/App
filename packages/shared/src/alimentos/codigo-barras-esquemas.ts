import { z } from "zod";
import { categoriaAlimentoSchema } from "../dominio/enums.ts";

/** De dónde salió el alimento que devuelve la búsqueda por código (C-45, design D3 y D7). */
export const ORIGENES_CODIGO_BARRAS = ["propio", "base", "open_food_facts"] as const;
export type OrigenCodigoBarras = (typeof ORIGENES_CODIGO_BARRAS)[number];

/** Pedido a la Edge Function `buscar-codigo-barras`. */
export const pedidoBuscarCodigoSchema = z.object({
  gimnasio_id: z.uuid(),
  codigo: z.string().min(1).max(30),
});
export type PedidoBuscarCodigo = z.infer<typeof pedidoBuscarCodigoSchema>;

const decimal = z.number().nullable();

/** Lo que tenga un producto incompleto para precargar «Crear alimento» (valores cada 100 g). */
export const borradorCodigoSchema = z.object({
  codigo: z.string(),
  nombre: z.string().nullable(),
  marca: z.string().nullable(),
  categoria: categoriaAlimentoSchema,
  kcal100g: decimal,
  proteinas100g: decimal,
  carbohidratos100g: decimal,
  grasas100g: decimal,
  fibra100g: decimal,
  azucares100g: decimal,
  sodioMg100g: decimal,
  porcion: z.object({ nombre: z.string(), gramos: z.number() }).nullable(),
  faltan: z.array(z.enum(["kcal", "proteinas", "carbohidratos", "grasas"])),
});
export type BorradorCodigo = z.infer<typeof borradorCodigoSchema>;

/** Respuesta 200 de la función. Los errores van con su código y un estado HTTP distinto de 200. */
export const respuestaBuscarCodigoSchema = z.discriminatedUnion("estado", [
  z.object({ estado: z.literal("encontrado"), alimento_id: z.uuid(), origen: z.enum(ORIGENES_CODIGO_BARRAS) }),
  z.object({ estado: z.literal("incompleto"), borrador: borradorCodigoSchema }),
  z.object({ estado: z.literal("no_encontrado") }),
  z.object({ estado: z.literal("no_disponible") }),
]);
export type RespuestaBuscarCodigo = z.infer<typeof respuestaBuscarCodigoSchema>;

/** Códigos de error de `buscar-codigo-barras`. */
export const CODIGOS_ERROR_CODIGO_BARRAS = [
  "SIN_SESION",
  "DATOS_INVALIDOS",
  "CODIGO_INVALIDO",
  "SIN_PERMISO",
  "DEMASIADAS_CONSULTAS",
  "ERROR_INTERNO",
] as const;
export type CodigoErrorCodigoBarras = (typeof CODIGOS_ERROR_CODIGO_BARRAS)[number];

/** Consultas a Open Food Facts por socio en la ventana (design D6); la base repite estos números. */
export const TOPE_CONSULTAS_CODIGO_BARRAS = 30;
export const VENTANA_CONSULTAS_CODIGO_BARRAS_MINUTOS = 10;
