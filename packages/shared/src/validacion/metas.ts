import { z } from "zod";

/** Límites de `meta_nutricional` (migración de C-20); la app los valida antes de guardar. */
export const RANGO_KCAL = { min: 500, max: 10000 } as const;
export const RANGO_MACRO_G = { min: 0, max: 1000 } as const;
export const RANGO_AGUA_ML = { min: 0, max: 10000 } as const;

const gramos = z.number().min(RANGO_MACRO_G.min).max(RANGO_MACRO_G.max);

/** Una meta editada a mano en "Tus metas" (spec objetivos-nutricionales-en-la-app, design D5). */
export const metaEditadaSchema = z.object({
  kcal: z.number().int().min(RANGO_KCAL.min).max(RANGO_KCAL.max),
  proteinasG: gramos,
  carbohidratosG: gramos,
  grasasG: gramos,
  aguaMl: z.number().int().min(RANGO_AGUA_ML.min).max(RANGO_AGUA_ML.max).nullable(),
});

export type MetaEditada = z.infer<typeof metaEditadaSchema>;
