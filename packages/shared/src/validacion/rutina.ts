import { z } from "zod";

// Mismos límites que la base (C-12 D5). Pesos en kg, duraciones en segundos y distancias en
// metros (regla dura 7): la conversión a la unidad del socio es solo de presentación.

/** Tope de ejercicios por rutina (lo exige también un trigger de la base). */
export const MAX_EJERCICIOS_RUTINA = 50;
export const MAX_NOMBRE_RUTINA = 80;
export const MAX_NOTAS_RUTINA = 2000;
export const MAX_NOTAS_EJERCICIO_RUTINA = 500;

/** Texto opcional: se recorta y, si queda vacío, es null. */
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((texto) => (texto ? texto : null));

const entero = (min: number, max: number) => z.int().min(min).max(max).nullish().transform((v) => v ?? null);
const numero = (min: number, max: number) => z.number().min(min).max(max).nullish().transform((v) => v ?? null);

/** Un ejercicio de la rutina con sus objetivos, todos opcionales (C-12 D5). */
export const ejercicioDeRutinaSchema = z
  .object({
    ejercicioId: z.guid(),
    grupoSuperserie: entero(1, 50),
    seriesObjetivo: entero(1, 20),
    pesoObjetivoKg: numero(0, 1000),
    repsObjetivo: entero(1, 999),
    repsMin: entero(1, 999),
    repsMax: entero(1, 999),
    duracionObjetivoS: entero(1, 86400),
    distanciaObjetivoM: numero(1, 1_000_000),
    descansoS: entero(0, 3600),
    notas: textoOpcional(MAX_NOTAS_EJERCICIO_RUTINA),
  })
  .superRefine((ej, ctx) => {
    const hayRango = ej.repsMin != null || ej.repsMax != null;
    if (ej.repsObjetivo != null && hayRango) {
      ctx.addIssue({ code: "custom", path: ["repsObjetivo"], message: "Elegí repeticiones fijas o un rango, no las dos." });
    } else if (hayRango && (ej.repsMin == null || ej.repsMax == null)) {
      ctx.addIssue({
        code: "custom",
        path: [ej.repsMin == null ? "repsMin" : "repsMax"],
        message: "Completá el mínimo y el máximo.",
      });
    } else if (ej.repsMin != null && ej.repsMax != null && ej.repsMin > ej.repsMax) {
      ctx.addIssue({ code: "custom", path: ["repsMax"], message: "El mínimo no puede ser mayor que el máximo." });
    }
  });

export type EjercicioDeRutina = z.infer<typeof ejercicioDeRutinaSchema>;
export type EjercicioDeRutinaEntrada = z.input<typeof ejercicioDeRutinaSchema>;

/** La rutina completa que guarda el socio (`guardar_rutina`, design.md D4). */
export const rutinaSchema = z.object({
  nombre: z.string().trim().min(1).max(MAX_NOMBRE_RUTINA),
  notas: textoOpcional(MAX_NOTAS_RUTINA),
  ejercicios: z.array(ejercicioDeRutinaSchema).max(MAX_EJERCICIOS_RUTINA),
});

export type Rutina = z.infer<typeof rutinaSchema>;

/** Ejercicios en el formato de `guardar_rutina` (columnas de la base), en el orden de la rutina. */
export function ejerciciosParaGuardar(ejercicios: readonly EjercicioDeRutina[]) {
  return ejercicios.map((ej) => ({
    ejercicio_id: ej.ejercicioId,
    grupo_superserie: ej.grupoSuperserie,
    series_objetivo: ej.seriesObjetivo,
    peso_objetivo_kg: ej.pesoObjetivoKg,
    reps_objetivo: ej.repsObjetivo,
    reps_min: ej.repsMin,
    reps_max: ej.repsMax,
    duracion_objetivo_s: ej.duracionObjetivoS,
    distancia_objetivo_m: ej.distanciaObjetivoM,
    descanso_s: ej.descansoS,
    notas: ej.notas,
  }));
}
