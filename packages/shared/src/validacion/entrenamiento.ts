import { z } from "zod";
import {
  CAMPOS_POR_TIPO_EJERCICIO,
  tipoEjercicioSchema,
  tipoSerieSchema,
  type CampoSerie,
} from "../dominio/enums";

// Pedido de `sync_entrenamiento` (C-14, D3). Mismos límites que la base, que vuelve a validar todo.
// Unidades canónicas (regla dura 7): kg, segundos y metros.

export const MAX_EJERCICIOS_ENTRENAMIENTO = 50;
export const MAX_SERIES_EJERCICIO = 50;
export const MAX_TITULO_ENTRENAMIENTO = 120;
export const MAX_NOTAS_ENTRENAMIENTO = 2000;
export const MAX_NOTA_EJERCICIO_ENTRENAMIENTO = 500;
/** Peso corporal informado por el teléfono para el volumen (D6). */
export const RANGO_PESO_CORPORAL_KG = { min: 20, max: 400 } as const;

const opcional = <T extends z.ZodType>(esquema: T) =>
  esquema.nullish().transform((v): z.output<T> | null => v ?? null);

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((texto) => (texto ? texto : null));

const fecha = z.iso.datetime({ offset: true });

const CAMPOS_SERIE: readonly CampoSerie[] = ["pesoKg", "reps", "duracionS", "distanciaM"];

export const serieRegistradaSchema = z
  .object({
    id: z.guid(),
    numero: z.int().min(1).max(MAX_SERIES_EJERCICIO),
    tipoSerie: tipoSerieSchema,
    pesoKg: opcional(z.number().min(0).max(1000)),
    reps: opcional(z.int().min(0).max(1000)),
    duracionS: opcional(z.int().min(0).max(86_400)),
    distanciaM: opcional(z.number().min(0).max(1_000_000)),
    /** RN-EN-06: RPE de 1 a 10 en pasos de 0,5, o RIR de 0 a 10; nunca los dos (SU-07). */
    rpe: opcional(z.number().min(1).max(10).multipleOf(0.5)),
    rir: opcional(z.int().min(0).max(10)),
    completada: z.boolean(),
    completadaEn: opcional(fecha),
    borrada: z.boolean().default(false),
  })
  .superRefine((serie, ctx) => {
    if (serie.rpe != null && serie.rir != null) {
      ctx.addIssue({ code: "custom", path: ["rir"], message: "RPE y RIR son excluyentes." });
    }
    if (serie.completada && serie.completadaEn == null) {
      ctx.addIssue({ code: "custom", path: ["completadaEn"], message: "Falta la hora en que se completó." });
    }
  });

export const ejercicioDeEntrenamientoSchema = z
  .object({
    id: z.guid(),
    ejercicioId: z.guid(),
    /** Tipo del ejercicio, para validar los campos en el teléfono. El servidor usa el tipo guardado. */
    tipoEjercicio: tipoEjercicioSchema,
    orden: z.int().min(1).max(MAX_EJERCICIOS_ENTRENAMIENTO),
    grupoSuperserie: opcional(z.int().min(1).max(50)),
    nota: textoOpcional(MAX_NOTA_EJERCICIO_ENTRENAMIENTO),
    descansoS: opcional(z.int().min(0).max(3600)),
    series: z.array(serieRegistradaSchema).max(MAX_SERIES_EJERCICIO),
  })
  .superRefine((ejercicio, ctx) => {
    const permitidos: readonly CampoSerie[] = CAMPOS_POR_TIPO_EJERCICIO[ejercicio.tipoEjercicio];
    ejercicio.series.forEach((serie, i) => {
      for (const campo of CAMPOS_SERIE) {
        if (serie[campo] != null && !permitidos.includes(campo)) {
          ctx.addIssue({
            code: "custom",
            path: ["series", i, campo],
            message: "Ese dato no corresponde al tipo de ejercicio.",
          });
        }
      }
    });
  });

export const entrenamientoSyncSchema = z
  .object({
    id: z.guid(),
    gimnasioId: z.guid(),
    version: z.int().min(1),
    dispositivoId: z.string().trim().min(1).max(100),
    rutinaId: opcional(z.guid()),
    sedeId: opcional(z.guid()),
    titulo: z.string().trim().min(1).max(MAX_TITULO_ENTRENAMIENTO),
    notas: textoOpcional(MAX_NOTAS_ENTRENAMIENTO),
    inicio: fecha,
    fin: opcional(fecha),
    pesoCorporalKg: opcional(z.number().min(RANGO_PESO_CORPORAL_KG.min).max(RANGO_PESO_CORPORAL_KG.max)),
    visibleEntrenador: z.boolean().default(false),
    fotoPath: opcional(z.string().min(1).max(300)),
    borrado: z.boolean().default(false),
    ejercicios: z.array(ejercicioDeEntrenamientoSchema).max(MAX_EJERCICIOS_ENTRENAMIENTO),
  })
  .superRefine((entreno, ctx) => {
    if (entreno.fin != null && Date.parse(entreno.fin) < Date.parse(entreno.inicio)) {
      ctx.addIssue({ code: "custom", path: ["fin"], message: "El fin no puede ser anterior al inicio." });
    }
    const ordenes = new Set<number>();
    entreno.ejercicios.forEach((ejercicio, i) => {
      if (ordenes.has(ejercicio.orden)) {
        ctx.addIssue({ code: "custom", path: ["ejercicios", i, "orden"], message: "Orden repetido." });
      }
      ordenes.add(ejercicio.orden);
    });
  });

export type EntrenamientoSync = z.output<typeof entrenamientoSyncSchema>;
export type EntrenamientoSyncEntrada = z.input<typeof entrenamientoSyncSchema>;
