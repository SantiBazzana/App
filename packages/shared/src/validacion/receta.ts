import { z } from "zod";
import { redondear } from "../util/redondear";

const ingredienteSchema = z.object({
  kcalPor100g: z.number().min(0),
  proteinasPor100g: z.number().min(0),
  carbohidratosPor100g: z.number().min(0),
  grasasPor100g: z.number().min(0),
  gramos: z.number().gt(0),
});

export type IngredienteReceta = z.infer<typeof ingredienteSchema>;

/** Receta casera (RN-AL-05). */
export const recetaSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  porciones: z.int().min(1),
  ingredientes: z.array(ingredienteSchema).min(1),
});

export interface ValoresPorPorcion {
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
}

/** Suma los ingredientes según sus gramos y divide por las porciones, con un decimal. */
export function calcularRecetaPorPorcion(
  ingredientes: readonly IngredienteReceta[],
  porciones: number,
): ValoresPorPorcion {
  const total = { kcal: 0, proteinasG: 0, carbohidratosG: 0, grasasG: 0 };
  for (const i of ingredientes) {
    const factor = i.gramos / 100;
    total.kcal += i.kcalPor100g * factor;
    total.proteinasG += i.proteinasPor100g * factor;
    total.carbohidratosG += i.carbohidratosPor100g * factor;
    total.grasasG += i.grasasPor100g * factor;
  }
  return {
    kcal: redondear(total.kcal / porciones, 1),
    proteinasG: redondear(total.proteinasG / porciones, 1),
    carbohidratosG: redondear(total.carbohidratosG / porciones, 1),
    grasasG: redondear(total.grasasG / porciones, 1),
  };
}
