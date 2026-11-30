import { z } from "zod";
import { tipoSerieSchema } from "../dominio/enums";

// Valores no negativos en unidades canónicas (regla dura 7): kg, segundos y metros.
const kg = z.number().min(0);
const reps = z.int().min(0);
const segundos = z.int().min(0);
const metros = z.number().min(0);

const comunes = {
  tipoSerie: tipoSerieSchema,
  completada: z.boolean().default(false),
  /** Esfuerzo percibido, 1 a 10 en pasos de 0,5 (RN-EN-06). */
  rpe: z.number().min(1).max(10).multipleOf(0.5).optional(),
  /** Repeticiones en reserva, 0 a 10 (RN-EN-06). */
  rir: z.int().min(0).max(10).optional(),
};

/**
 * Una serie exige exactamente los campos de su tipo de ejercicio (RN-EJ-03) y rechaza los demás.
 * En los tipos con peso corporal, `pesoKg` es el lastre o la asistencia.
 */
export const serieSchema = z
  .discriminatedUnion("tipoEjercicio", [
    z.strictObject({ tipoEjercicio: z.literal("peso_reps"), ...comunes, pesoKg: kg, reps }),
    z.strictObject({ tipoEjercicio: z.literal("reps_peso_corporal"), ...comunes, reps }),
    z.strictObject({ tipoEjercicio: z.literal("peso_corporal_lastre"), ...comunes, reps, pesoKg: kg }),
    z.strictObject({ tipoEjercicio: z.literal("peso_corporal_asistido"), ...comunes, reps, pesoKg: kg }),
    z.strictObject({ tipoEjercicio: z.literal("duracion"), ...comunes, duracionS: segundos }),
    z.strictObject({ tipoEjercicio: z.literal("duracion_peso"), ...comunes, pesoKg: kg, duracionS: segundos }),
    z.strictObject({ tipoEjercicio: z.literal("distancia_duracion"), ...comunes, distanciaM: metros, duracionS: segundos }),
    z.strictObject({ tipoEjercicio: z.literal("peso_distancia"), ...comunes, pesoKg: kg, distanciaM: metros }),
  ])
  .superRefine((serie, ctx) => {
    if (serie.rpe != null && serie.rir != null) {
      ctx.addIssue({
        code: "custom",
        path: ["rir"],
        message: "RPE y RIR son excluyentes: cargá solo uno.",
      });
    }
  });

export type SerieValidada = z.infer<typeof serieSchema>;
