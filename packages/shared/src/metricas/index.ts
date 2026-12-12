import { z } from "zod";

/**
 * Métricas del gimnasio y socios en riesgo (C-42). Los números salen solo del servidor; acá se
 * valida lo que devuelven las RPC (regla dura 5) y se hacen las cuentas de presentación.
 */

export const MIN_DIAS_RIESGO = 5;
export const MAX_DIAS_RIESGO = 60;
export const MIN_SOCIOS_METRICAS = 5;
export const SEMANAS_DE_METRICAS = 12;
export const RIESGO_POR_PAGINA = 50;
export const TRAMOS_RIESGO = ["hasta_30", "de_31_a_60", "mas_de_60", "sin_entrenamientos"] as const;
export type TramoRiesgo = (typeof TRAMOS_RIESGO)[number];

const cantidad = z.number().int().min(0);
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const semanaSchema = z.object({ lunes: fecha, socios: cantidad, activos: cantidad, entrenamientos: cantidad });
const horarioSchema = z.object({
  dia: z.number().int().min(1).max(7),
  franja: z.number().int().min(0).max(22),
  entrenamientos: cantidad,
});
const retencionSchema = z.object({ dias: cantidad, grupo: cantidad, retenidos: cantidad.nullable() });

export const metricasSchema = z.object({
  hoy: fecha,
  socios: cantidad,
  suficientes: z.boolean(),
  enRiesgo: cantidad,
  umbral: cantidad,
  semanas: z.array(semanaSchema),
  horarios: z.array(horarioSchema),
  semanasDeHorarios: cantidad,
  retencion: z.array(retencionSchema),
});
export type MetricasDelGimnasio = z.infer<typeof metricasSchema>;
export type SemanaDeUso = z.infer<typeof semanaSchema>;
export type RetencionDeUso = z.infer<typeof retencionSchema>;

export const socioEnRiesgoSchema = z.object({
  membresia_id: z.uuid(),
  nombre: z.string().nullable(),
  apellido: z.string().nullable(),
  email: z.string(),
  sedes: z.array(z.object({ id: z.uuid(), nombre: z.string() })),
  alta: fecha,
  ultimo_entrenamiento: fecha.nullable(),
  dias_sin_entrenar: cantidad,
  total: cantidad,
});
export type SocioEnRiesgo = z.infer<typeof socioEnRiesgoSchema>;

/** Lo que se escribe en el formulario del umbral: un entero de 5 a 60. */
export const umbralSchema = z
  .string()
  .trim()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().min(MIN_DIAS_RIESGO).max(MAX_DIAS_RIESGO));

export const porcentaje = (parte: number, total: number): number | null =>
  total > 0 ? Math.round((parte / total) * 100) : null;

export const porSocio = (entrenamientos: number, activos: number): number | null =>
  activos > 0 ? Math.round((entrenamientos / activos) * 10) / 10 : null;

export type ResumenSemanal = {
  socios: number;
  activos: number;
  entrenamientos: number;
  porcentajeActivos: number | null;
  entrenamientosPorSocio: number | null;
  diferenciaActivos: number | null;
  diferenciaEntrenamientos: number | null;
};

/** La última semana completa: la última del listado es la que está en curso. */
export function resumenDeLaSemanaPasada(semanas: readonly SemanaDeUso[]): ResumenSemanal | null {
  const pasada = semanas.at(-2);
  if (!pasada) return null;
  const anterior = semanas.at(-3);
  return {
    socios: pasada.socios,
    activos: pasada.activos,
    entrenamientos: pasada.entrenamientos,
    porcentajeActivos: porcentaje(pasada.activos, pasada.socios),
    entrenamientosPorSocio: porSocio(pasada.entrenamientos, pasada.activos),
    diferenciaActivos: anterior ? pasada.activos - anterior.activos : null,
    diferenciaEntrenamientos: anterior ? pasada.entrenamientos - anterior.entrenamientos : null,
  };
}

export type CeldaDeHorario = { dia: number; promedio: number; nivel: 0 | 1 | 2 | 3 | 4 };
export type GrillaDeHorarios = {
  filas: { franja: number; celdas: CeldaDeHorario[] }[];
  pico: { dia: number; franja: number };
};

const nivelDeCalor = (parte: number): CeldaDeHorario["nivel"] =>
  parte <= 0 ? 0 : parte <= 0.25 ? 1 : parte <= 0.5 ? 2 : parte <= 0.75 ? 3 : 4;

/**
 * Entrenamientos por día y franja de 2 horas, promediados por semana. El calor se gradúa contra
 * el horario más usado. Se muestran las franjas desde las 6, o antes si hubo entrenamientos.
 */
export function grillaDeHorarios(
  horarios: readonly MetricasDelGimnasio["horarios"][number][],
  semanas: number,
): GrillaDeHorarios | null {
  if (semanas <= 0) return null;
  const orden = [...horarios].sort((a, b) => a.dia - b.dia || a.franja - b.franja);
  let pico = orden[0];
  if (!pico) return null;
  for (const h of orden) if (h.entrenamientos > pico.entrenamientos) pico = h;
  const maximo = pico.entrenamientos;
  const desde = Math.min(6, ...orden.map((h) => h.franja));
  const filas = Array.from({ length: (22 - desde) / 2 + 1 }, (_, i) => {
    const franja = desde + i * 2;
    return {
      franja,
      celdas: Array.from({ length: 7 }, (_, d): CeldaDeHorario => {
        const total = orden.find((h) => h.dia === d + 1 && h.franja === franja)?.entrenamientos ?? 0;
        return { dia: d + 1, promedio: Math.round(total / semanas), nivel: nivelDeCalor(total / maximo) };
      }),
    };
  });
  return { filas, pico: { dia: pico.dia, franja: pico.franja } };
}
