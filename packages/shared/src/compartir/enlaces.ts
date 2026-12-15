// C-31: enlace de solo lectura. El pedido lo valida la app, la respuesta de `leer_enlace_compartido`
// la valida la web, y el armado del informe (totales, meta de cada día, mejor serie) sale de acá.
import { z } from "zod";
import { MOMENTOS_COMIDA, momentoComidaSchema, tipoDiaSchema, tipoEjercicioSchema, tipoSerieSchema } from "../dominio/enums.ts";
import { mejorSerie } from "../entrenamiento/progreso.ts";
import type { SerieParaMetricas } from "../entrenamiento/tipos.ts";
import { totalesDelDia, type ValoresItem } from "../nutricion/diario.ts";
import { sumarDias } from "../nutricion/historial.ts";
import { metaDelDia, type MetaGuardada } from "../nutricion/metas-del-dia.ts";
import { redondear } from "../util/redondear.ts";

export const SECCIONES_ENLACE = ["comidas", "fotos", "peso", "entrenamientos"] as const;
export type SeccionEnlace = (typeof SECCIONES_ENLACE)[number];
export const DIAS_DE_ENLACE = [7, 15, 30] as const;
export const MAX_ENLACES_VIGENTES = 5;
export const MAX_DIAS_DE_RANGO = 366;

const fechaSchema = z.iso.date();
const seccionSchema = z.enum(SECCIONES_ENLACE);

/** `hoy` es el día local del socio: un rango no puede terminar en el futuro. */
export function pedidoEnlaceSchema(hoy: string) {
  return z
    .object({
      desde: fechaSchema,
      hasta: fechaSchema,
      secciones: z
        .array(seccionSchema)
        .min(1)
        .refine((s) => !s.includes("fotos") || s.includes("comidas")),
      dias: z.union(DIAS_DE_ENLACE.map((d) => z.literal(d))),
    })
    .refine((p) => p.desde <= p.hasta && p.hasta <= hoy && sumarDias(p.desde, MAX_DIAS_DE_RANGO - 1) >= p.hasta, {
      path: ["desde"],
    });
}
export type PedidoEnlace = z.infer<ReturnType<typeof pedidoEnlaceSchema>>;

export type EstadoEnlace = "vigente" | "vencido" | "revocado";

export function estadoDeEnlace(e: { venceEn: string; revocadoEn: string | null }, ahora: Date): EstadoEnlace {
  if (e.revocadoEn) return "revocado";
  return Date.parse(e.venceEn) <= ahora.getTime() ? "vencido" : "vigente";
}

export const urlDeEnlace = (sitio: string, token: string) => `${sitio.replace(/\/+$/, "")}/compartido/${token}`;

const numero = z.number();
const numeroONada = z.number().nullable();

export const enlaceAbiertoSchema = z.object({
  resultado: z.literal("OK"),
  gimnasioId: z.guid(),
  cadena: z.string(),
  nombre: z.string(),
  desde: fechaSchema,
  hasta: fechaSchema,
  venceEn: z.string(),
  secciones: z.array(seccionSchema),
  comidas: z
    .array(
      z.object({
        fecha: fechaSchema,
        momento: momentoComidaSchema,
        momentoNombre: z.string().nullable(),
        items: z.array(
          z.object({ nombre: z.string(), gramos: numeroONada, kcal: numero, proteinasG: numero, carbohidratosG: numero, grasasG: numero }),
        ),
      }),
    )
    .optional(),
  agua: z.array(z.object({ fecha: fechaSchema, ml: numero })).optional(),
  metas: z
    .array(
      z.object({
        vigenteDesde: fechaSchema,
        tipoDia: tipoDiaSchema,
        kcal: numero,
        proteinasG: numero,
        carbohidratosG: numero,
        grasasG: numero,
        aguaMl: numeroONada,
      }),
    )
    .optional(),
  diasConEntreno: z.array(fechaSchema).optional(),
  fotos: z.array(z.object({ fecha: fechaSchema, momento: momentoComidaSchema, ruta: z.string() })).optional(),
  peso: z.array(z.object({ fecha: fechaSchema, kg: numero })).optional(),
  entrenamientos: z
    .array(
      z.object({
        fecha: fechaSchema,
        titulo: z.string(),
        duracionS: numeroONada,
        volumenKg: numero,
        ejercicios: z.array(
          z.object({
            nombre: z.string(),
            tipo: tipoEjercicioSchema,
            series: z.array(
              z.object({ tipoSerie: tipoSerieSchema, pesoKg: numeroONada, reps: numeroONada, duracionS: numeroONada, distanciaM: numeroONada }),
            ),
          }),
        ),
      }),
    )
    .optional(),
});
export type EnlaceAbierto = z.infer<typeof enlaceAbiertoSchema>;

export const enlaceLeidoSchema = z.discriminatedUnion("resultado", [
  enlaceAbiertoSchema,
  z.object({ resultado: z.literal("NO_DISPONIBLE") }),
  z.object({ resultado: z.literal("DEMASIADOS_INTENTOS") }),
]);
export type EnlaceLeido = z.infer<typeof enlaceLeidoSchema>;

type Comida = NonNullable<EnlaceAbierto["comidas"]>[number];

export interface DiaDelInforme {
  fecha: string;
  comidas: Comida[];
  total: ValoresItem;
  meta: MetaGuardada | null;
  aguaMl: number;
  fotos: string[];
}

/** Lo que necesita el armado: lo comparten el enlace y el informe PDF (C-32, D6). */
export type DatosCompartidos = Omit<EnlaceAbierto, "resultado" | "venceEn">;

export function armarInforme(datos: DatosCompartidos) {
  const comidas = (datos.comidas ?? []).filter((c) => c.items.length > 0);
  const agua = new Map((datos.agua ?? []).map((a) => [a.fecha, a.ml]));
  const conEntreno = new Set(datos.diasConEntreno ?? []);
  const fechas = [...new Set([...comidas.map((c) => c.fecha), ...agua.keys()])].sort().reverse();

  const dias: DiaDelInforme[] = fechas.map((fecha) => {
    const delDia = comidas
      .filter((c) => c.fecha === fecha)
      .sort((a, b) => MOMENTOS_COMIDA.indexOf(a.momento) - MOMENTOS_COMIDA.indexOf(b.momento));
    return {
      fecha,
      comidas: delDia,
      total: totalesDelDia(delDia.flatMap((c) => c.items.map((i) => ({ ...i, momento: c.momento })))).total,
      meta: metaDelDia(datos.metas ?? [], fecha, conEntreno.has(fecha)),
      aguaMl: agua.get(fecha) ?? 0,
      fotos: (datos.fotos ?? []).filter((f) => f.fecha === fecha).map((f) => f.ruta),
    };
  });

  const registrados = dias.filter((d) => d.comidas.length > 0);
  const media = (campo: "kcal" | "proteinasG") =>
    redondear(registrados.reduce((s, d) => s + d.total[campo], 0) / registrados.length, 0);
  const diasDelRango = Math.round((Date.parse(datos.hasta) - Date.parse(datos.desde)) / 86_400_000) + 1;

  const entrenamientos = (datos.entrenamientos ?? []).map((e) => ({
    ...e,
    ejercicios: e.ejercicios.map((ej) => {
      const series: SerieParaMetricas[] = ej.series.map((s) => ({ ...s, completada: true }));
      // Sin peso corporal: el enlace puede no compartirlo, y la mejor serie igual se decide por reps.
      const mejor = mejorSerie(ej.tipo, [{ inicio: e.fecha, pesoCorporalKg: null, series }]);
      return { nombre: ej.nombre, tipo: ej.tipo, series: ej.series.length, mejor: mejor?.serie ?? null };
    }),
  }));

  const peso = datos.peso ?? [];
  return {
    dias,
    promedio: registrados.length
      ? { kcal: media("kcal"), proteinasG: media("proteinasG"), diasConRegistro: registrados.length, diasDelRango }
      : null,
    peso,
    entrenamientos,
    sinDatos: dias.length === 0 && peso.length === 0 && entrenamientos.length === 0,
  };
}
export type Informe = ReturnType<typeof armarInforme>;
