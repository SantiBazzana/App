import { z } from "zod";
import { redondear } from "../util/redondear";

const gramos = z.number().min(0);

/** Alimento personalizado (RN-AL-03). Los valores son por porción de referencia. */
export const alimentoPersonalizadoSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  marca: z.string().trim().max(80).optional(),
  porcionGramos: z.number().gt(0),
  kcal: z.number().min(0),
  proteinasG: gramos,
  carbohidratosG: gramos,
  grasasG: gramos,
  fibraG: gramos.optional(),
  azucaresG: gramos.optional(),
  sodioMg: z.number().min(0).optional(),
});

export type AlimentoPersonalizado = z.infer<typeof alimentoPersonalizadoSchema>;

/** RN-AL-04: margen tolerado entre kcal cargadas y kcal que surgen de los macros. */
export const MARGEN_KCAL_MACROS = 0.15;

export interface AdvertenciaKcal {
  advertir: boolean;
  kcalEsperadas: number;
  /** Diferencia relativa en %, con un decimal; null si los macros suman 0 kcal. */
  diferenciaPorcentaje: number | null;
}

/** Advierte (no bloquea) si las kcal se alejan más del 15 % de P·4 + C·4 + G·9. */
export function advertenciaKcalMacros(valores: {
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
}): AdvertenciaKcal {
  const kcalEsperadas = valores.proteinasG * 4 + valores.carbohidratosG * 4 + valores.grasasG * 9;
  if (kcalEsperadas === 0) {
    return { advertir: valores.kcal > 0, kcalEsperadas, diferenciaPorcentaje: null };
  }
  const diferencia = Math.abs(valores.kcal - kcalEsperadas) / kcalEsperadas;
  return {
    advertir: diferencia > MARGEN_KCAL_MACROS,
    kcalEsperadas,
    diferenciaPorcentaje: redondear(diferencia * 100, 1),
  };
}
