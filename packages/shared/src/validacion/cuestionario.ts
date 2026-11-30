import { z } from "zod";
import { nivelActividadSchema, objetivoSchema, sexoSchema } from "../dominio/enums";
import type { FechaISO } from "../nutricion/edad";

/** Rangos plausibles del cuestionario inicial (spec validacion-de-datos-de-dominio). */
export const RANGO_PESO_KG = { min: 25, max: 350 } as const;
export const RANGO_ALTURA_CM = { min: 100, max: 250 } as const;

/**
 * Cuestionario nutricional inicial (US-050). Recibe la fecha de hoy para validar que la
 * fecha de nacimiento no sea futura sin leer el reloj (determinista y testeable).
 */
export function crearCuestionarioNutricionalSchema(hoy: FechaISO) {
  return z.object({
    fechaNacimiento: z.iso.date().refine((fecha) => fecha <= hoy, {
      message: "La fecha de nacimiento no puede ser futura.",
    }),
    pesoKg: z.number().min(RANGO_PESO_KG.min).max(RANGO_PESO_KG.max),
    alturaCm: z.number().min(RANGO_ALTURA_CM.min).max(RANGO_ALTURA_CM.max),
    sexo: sexoSchema,
    nivelActividad: nivelActividadSchema,
    objetivo: objetivoSchema,
  });
}

export type CuestionarioNutricional = z.infer<ReturnType<typeof crearCuestionarioNutricionalSchema>>;
