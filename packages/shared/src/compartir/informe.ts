// C-32: informe PDF. El pedido lo valida la app, los datos de `datos_informe` los valida la Edge
// Function `generar-informe` y el contenido (semanas, promedios, totales, tope de fotos) sale de acá.
// La función lo importa en Deno: los imports relativos llevan la extensión escrita.
import { z } from "zod";
import { semanaDe, sumarDias } from "../nutricion/historial.ts";
import { metaDelDia } from "../nutricion/metas-del-dia.ts";
import { redondear } from "../util/redondear.ts";
import { armarInforme, enlaceAbiertoSchema, SECCIONES_ENLACE, type DiaDelInforme } from "./enlaces.ts";

export const MAX_DIAS_DE_INFORME = 92;
export const MAX_FOTOS_DE_INFORME = 60;
/** La función tiene CPU acotada: con las fotos que sube la app (~300 KB) entran las 60. */
export const MAX_BYTES_DE_FOTOS_DE_INFORME = 20 * 1024 * 1024;

export const CODIGOS_ERROR_INFORME = [
  "SIN_SESION",
  "DATOS_INVALIDOS",
  "NO_ES_MIEMBRO",
  "SIN_CONSENTIMIENTO",
  "FALTA_FECHA_NACIMIENTO",
  "REQUIERE_AUTORIZACION_TUTOR",
  "SECCIONES_INVALIDAS",
  "RANGO_INVALIDO",
  "DEMASIADOS_PEDIDOS",
  "SIN_DATOS",
  "ERROR_INTERNO",
] as const;
export type CodigoErrorInforme = (typeof CODIGOS_ERROR_INFORME)[number];

export const errorInformeSchema = z.object({ error: z.object({ codigo: z.enum(CODIGOS_ERROR_INFORME) }) });

const fechaSchema = z.iso.date();

/** `hoy` es el día local del socio: un rango no puede terminar en el futuro. */
export function pedidoInformeSchema(hoy: string) {
  return z
    .object({
      desde: fechaSchema,
      hasta: fechaSchema,
      secciones: z
        .array(z.enum(SECCIONES_ENLACE))
        .min(1)
        .refine((s) => !s.includes("fotos") || s.includes("comidas")),
    })
    .refine((p) => p.desde <= p.hasta && p.hasta <= hoy && sumarDias(p.desde, MAX_DIAS_DE_INFORME - 1) >= p.hasta, {
      path: ["desde"],
    });
}
export type PedidoInforme = z.infer<ReturnType<typeof pedidoInformeSchema>>;

/** Solo la forma: las reglas las aplica la base, que devuelve el código de cada una. */
export const pedidoFuncionInformeSchema = z
  .object({ gimnasioId: z.uuid(), desde: fechaSchema, hasta: fechaSchema, secciones: z.array(z.string()).max(8) })
  .strict();

export const datosInformeSchema = enlaceAbiertoSchema.omit({ resultado: true, venceEn: true }).extend({
  color: z.string().nullable(),
  zonaHoraria: z.string(),
  sinNutricion: z.boolean(),
});
export type DatosInforme = z.infer<typeof datosInformeSchema>;

export const nombreArchivoInforme = (desde: string, hasta: string) => `informe-${desde}-a-${hasta}.pdf`;

export interface PromedioMacros {
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
}

export interface SemanaDeInforme {
  desde: string;
  hasta: string;
  diasConRegistro: number;
  diasDelRango: number;
  promedio: PromedioMacros | null;
}

export interface DiaDeInforme extends DiaDelInforme {
  huboEntreno: boolean;
}

const diasEntre = (desde: string, hasta: string) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);

function promediar(valores: readonly PromedioMacros[]): PromedioMacros | null {
  if (!valores.length) return null;
  const media = (campo: keyof PromedioMacros) => redondear(valores.reduce((s, v) => s + v[campo], 0) / valores.length, 0);
  return { kcal: media("kcal"), proteinasG: media("proteinasG"), carbohidratosG: media("carbohidratosG"), grasasG: media("grasasG") };
}

export function armarContenidoInforme(datos: DatosInforme) {
  const fotosDelRango = [...(datos.fotos ?? [])].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const fotos = fotosDelRango.slice(0, MAX_FOTOS_DE_INFORME);
  const base = armarInforme({ ...datos, fotos });
  const diasDelRango = diasEntre(datos.desde, datos.hasta) + 1;
  const hayComidas = datos.comidas !== undefined;
  const conEntreno = new Set(datos.diasConEntreno ?? []);

  // Con la sección de comidas van todos los días del rango, también los que no tienen registro.
  const porFecha = new Map(base.dias.map((d) => [d.fecha, d]));
  const dias: DiaDeInforme[] = hayComidas
    ? Array.from({ length: diasDelRango }, (_, i) => {
        const fecha = sumarDias(datos.hasta, -i);
        const dia = porFecha.get(fecha) ?? {
          fecha,
          comidas: [],
          total: { kcal: 0, proteinasG: 0, carbohidratosG: 0, grasasG: 0 },
          meta: metaDelDia(datos.metas ?? [], fecha, conEntreno.has(fecha)),
          aguaMl: 0,
          fotos: fotos.filter((f) => f.fecha === fecha).map((f) => f.ruta),
        };
        return { ...dia, huboEntreno: conEntreno.has(fecha) };
      })
    : [];

  const registrados = dias.filter((d) => d.comidas.length > 0);
  const promedio = promediar(registrados.map((d) => d.total));

  const semanas: SemanaDeInforme[] = [];
  for (let dia = 0; hayComidas && dia < diasDelRango; ) {
    const desde = sumarDias(datos.desde, dia);
    const domingo = semanaDe(desde).hasta;
    const hasta = domingo < datos.hasta ? domingo : datos.hasta;
    const deLaSemana = registrados.filter((d) => d.fecha >= desde && d.fecha <= hasta);
    const largo = diasEntre(desde, hasta) + 1;
    semanas.push({
      desde,
      hasta,
      diasDelRango: largo,
      diasConRegistro: deLaSemana.length,
      promedio: promediar(deLaSemana.map((d) => d.total)),
    });
    dia += largo;
  }

  const primero = base.peso[0];
  const ultimo = base.peso.at(-1);
  const sesiones = base.entrenamientos;

  return {
    dias,
    semanas,
    promedio: promedio ? { ...promedio, diasConRegistro: registrados.length, diasDelRango } : null,
    metaPromedio: promediar(registrados.flatMap((d) => (d.meta ? [d.meta] : []))),
    peso: base.peso,
    variacionPeso:
      primero && ultimo && base.peso.length > 1
        ? { kg: redondear(ultimo.kg - primero.kg, 1), dias: diasEntre(primero.fecha, ultimo.fecha) }
        : null,
    entrenamientos: sesiones,
    totalesEntreno: sesiones.length
      ? {
          sesiones: sesiones.length,
          duracionS: sesiones.reduce((s, e) => s + (e.duracionS ?? 0), 0),
          volumenKg: redondear(sesiones.reduce((s, e) => s + e.volumenKg, 0), 1),
          diasEntrenados: new Set(sesiones.map((e) => e.fecha)).size,
          diasDelRango,
        }
      : null,
    fotosOmitidas: fotosDelRango.length - fotos.length,
    diasDelRango,
    sinDatos: base.sinDatos,
  };
}
export type ContenidoInforme = ReturnType<typeof armarContenidoInforme>;
