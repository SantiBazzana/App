import { z } from "zod";
import { equipamientoSchema, musculoSchema, tipoEjercicioSchema, type Musculo } from "../dominio/enums";

/** Largo máximo de las instrucciones y de los errores comunes de un ejercicio. */
export const MAX_TEXTO_EJERCICIO = 2000;

/** Texto libre opcional: se recorta y, si queda vacío, no tiene valor. */
const textoOpcional = z
  .string()
  .trim()
  .max(MAX_TEXTO_EJERCICIO)
  .optional()
  .transform((texto) => (texto ? texto : undefined));

/** Ejercicio personalizado del socio o del gimnasio (RN-EJ-04). */
export const ejercicioPersonalizadoSchema = z
  .object({
    nombre: z.string().trim().min(1).max(80),
    equipamiento: equipamientoSchema,
    musculoPrimario: musculoSchema,
    musculosSecundarios: z.array(musculoSchema).default([]),
    tipo: tipoEjercicioSchema,
    instrucciones: textoOpcional,
    erroresComunes: textoOpcional,
  })
  .superRefine(revisarSecundarios);

/** Los secundarios no repiten músculos ni incluyen el primario (también lo usa la biblioteca global, C-10). */
export function revisarSecundarios(
  ejercicio: { musculoPrimario: Musculo; musculosSecundarios: readonly Musculo[] },
  ctx: z.RefinementCtx,
): void {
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
}

export type EjercicioPersonalizado = z.infer<typeof ejercicioPersonalizadoSchema>;
