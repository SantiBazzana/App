import { z } from "zod";
import { equipamientoSchema, musculoSchema, tipoEjercicioSchema } from "../dominio/enums";

/** Ejercicio personalizado del socio o del gimnasio (RN-EJ-04). */
export const ejercicioPersonalizadoSchema = z
  .object({
    nombre: z.string().trim().min(1).max(80),
    equipamiento: equipamientoSchema,
    musculoPrimario: musculoSchema,
    musculosSecundarios: z.array(musculoSchema).default([]),
    tipo: tipoEjercicioSchema,
  })
  .superRefine((ejercicio, ctx) => {
    const secundarios = ejercicio.musculosSecundarios;
    if (secundarios.includes(ejercicio.musculoPrimario)) {
      ctx.addIssue({
        code: "custom",
        path: ["musculosSecundarios"],
        message: "Los músculos secundarios no pueden incluir el músculo primario.",
      });
    }
    if (new Set(secundarios).size !== secundarios.length) {
      ctx.addIssue({
        code: "custom",
        path: ["musculosSecundarios"],
        message: "Los músculos secundarios no pueden repetirse.",
      });
    }
  });

export type EjercicioPersonalizado = z.infer<typeof ejercicioPersonalizadoSchema>;
