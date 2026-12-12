import { z } from "zod";
import { metricaLogroSchema, tipoDesafioSchema, type TipoDesafio } from "../dominio/enums";
import type { FechaISO } from "../nutricion/edad";

/**
 * Desafíos del gimnasio, ranking y logros (C-41). Valida el formulario del panel con las mismas
 * reglas que la base y lo que devuelven las RPC (regla dura 5). El progreso, el ranking y los
 * logros los calcula solo el servidor.
 */

export const MIN_TITULO_DESAFIO = 3;
export const MAX_TITULO_DESAFIO = 60;
export const MAX_DESCRIPCION_DESAFIO = 300;
export const MIN_DIAS_DESAFIO = 7;
export const MAX_DIAS_DESAFIO = 31;
export const MAX_KILOS_DESAFIO = 10_000_000;
export const MIN_ALIAS = 3;
export const MAX_ALIAS = 20;

/** Catálogo, en el orden de la base. Los textos salen de i18n por clave. */
export const CLAVES_LOGRO = [
  "primer_entrenamiento",
  "sesiones_10",
  "sesiones_50",
  "sesiones_100",
  "sesiones_250",
  "nuevo_record",
  "racha_4",
  "racha_12",
  "racha_26",
  "desafio_cumplido",
] as const;
export type ClaveLogro = (typeof CLAVES_LOGRO)[number];
export const esClaveLogro = (clave: string): clave is ClaveLogro => (CLAVES_LOGRO as readonly string[]).includes(clave);

// ---------------------------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------------------------

const MS_POR_DIA = 86_400_000;

/** Días desde 1970 de una fecha `AAAA-MM-DD`; `null` si no es una fecha real. */
function numeroDeDia(fecha: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null;
  const ms = Date.parse(`${fecha}T00:00:00Z`);
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== fecha) return null;
  return ms / MS_POR_DIA;
}

/** Semana de lunes a domingo (el 1970-01-01 fue jueves). */
const semanaDeDia = (dia: number) => Math.floor((dia + 3) / 7);

/** Lo máximo que se puede pedir sin que el objetivo sea imposible; en kilos no hay tope por fechas. */
export function objetivoMaximo(tipo: TipoDesafio, inicio: FechaISO, fin: FechaISO): number | null {
  const desde = numeroDeDia(inicio);
  const hasta = numeroDeDia(fin);
  if (tipo === "volumen_ejercicio" || desde === null || hasta === null) return null;
  return tipo === "racha" ? semanaDeDia(hasta) - semanaDeDia(desde) + 1 : hasta - desde + 1;
}

/** Días que quedan hasta el último día del desafío (0 en el último). */
export function diasQueFaltan(hoy: FechaISO, fin: FechaISO): number {
  return Math.max(0, (numeroDeDia(fin) ?? 0) - (numeroDeDia(hoy) ?? 0));
}

// ---------------------------------------------------------------------------------------------
// Alias
// ---------------------------------------------------------------------------------------------

/** Igual que el check de la base: letras, números, espacio, punto y guiones. */
export const aliasSchema = z
  .string()
  .trim()
  .min(MIN_ALIAS)
  .max(MAX_ALIAS)
  .regex(/^[\p{L}\p{N} _.-]+$/u);

// ---------------------------------------------------------------------------------------------
// Formulario del panel
// ---------------------------------------------------------------------------------------------

export interface DesafioEntrada {
  titulo: string;
  descripcion: string;
  tipo: TipoDesafio;
  ejercicioId: string | null;
  objetivo: string;
  inicio: string;
  fin: string;
  rankingVisible: boolean;
}

export interface DesafioDatos {
  titulo: string;
  descripcion: string | null;
  tipo: TipoDesafio;
  ejercicioId: string | null;
  objetivo: number;
  inicio: FechaISO;
  fin: FechaISO;
  rankingVisible: boolean;
}

export type CodigoErrorDesafio =
  | "titulo"
  | "descripcion"
  | "ejercicio"
  | "fecha"
  | "inicio_pasado"
  | "fin_anterior"
  | "duracion_corta"
  | "duracion_larga"
  | "objetivo"
  | "objetivo_entero"
  | "objetivo_maximo";

export interface ErrorDesafio {
  codigo: CodigoErrorDesafio;
  /** Número para el texto: los días que dura o el máximo admitido. */
  n?: number;
}

export type ErroresDesafio = Partial<Record<keyof DesafioEntrada, ErrorDesafio>>;

export type ResultadoDesafio = { ok: true; datos: DesafioDatos } | { ok: false; errores: ErroresDesafio };

/** "20.000" son veinte mil y "2,5" dos y medio; un punto suelto ("2.5") se toma como decimal. */
function leerNumero(texto: string): number {
  const t = texto.trim();
  const conMiles = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t);
  return Number((conMiles ? t.replaceAll(".", "") : t).replace(",", "."));
}

/**
 * Valida el formulario. `hoy` es la fecha de la cadena; `null` al editar un desafío sin tocar sus
 * reglas, donde el inicio puede estar en el pasado.
 */
export function validarDesafio(entrada: DesafioEntrada, hoy: FechaISO | null): ResultadoDesafio {
  const errores: ErroresDesafio = {};
  const titulo = entrada.titulo.trim();
  if (titulo.length < MIN_TITULO_DESAFIO || titulo.length > MAX_TITULO_DESAFIO) errores.titulo = { codigo: "titulo" };
  const descripcion = entrada.descripcion.trim() || null;
  if (descripcion && descripcion.length > MAX_DESCRIPCION_DESAFIO) errores.descripcion = { codigo: "descripcion" };

  const conEjercicio = entrada.tipo === "volumen_ejercicio";
  if (conEjercicio && !entrada.ejercicioId) errores.ejercicioId = { codigo: "ejercicio" };

  const desde = numeroDeDia(entrada.inicio);
  const hasta = numeroDeDia(entrada.fin);
  if (desde === null) errores.inicio = { codigo: "fecha" };
  else if (hoy !== null && entrada.inicio < hoy) errores.inicio = { codigo: "inicio_pasado" };
  if (hasta === null) errores.fin = { codigo: "fecha" };

  let fechasValidas = false;
  if (desde !== null && hasta !== null) {
    const dias = hasta - desde + 1;
    if (dias < 1) errores.fin = { codigo: "fin_anterior" };
    else if (dias < MIN_DIAS_DESAFIO) errores.fin = { codigo: "duracion_corta", n: dias };
    else if (dias > MAX_DIAS_DESAFIO) errores.fin = { codigo: "duracion_larga", n: dias };
    else fechasValidas = true;
  }

  const objetivo = leerNumero(entrada.objetivo);
  if (!Number.isFinite(objetivo) || objetivo <= 0) errores.objetivo = { codigo: "objetivo" };
  else if (conEjercicio) {
    if (objetivo > MAX_KILOS_DESAFIO) errores.objetivo = { codigo: "objetivo_maximo", n: MAX_KILOS_DESAFIO };
  } else if (!Number.isInteger(objetivo)) errores.objetivo = { codigo: "objetivo_entero" };
  else if (fechasValidas) {
    const maximo = objetivoMaximo(entrada.tipo, entrada.inicio, entrada.fin);
    if (maximo !== null && objetivo > maximo) errores.objetivo = { codigo: "objetivo_maximo", n: maximo };
  }

  if (Object.keys(errores).length > 0) return { ok: false, errores };
  return {
    ok: true,
    datos: {
      titulo,
      descripcion,
      tipo: entrada.tipo,
      ejercicioId: conEjercicio ? entrada.ejercicioId : null,
      objetivo,
      inicio: entrada.inicio,
      fin: entrada.fin,
      rankingVisible: entrada.rankingVisible,
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Respuestas de las RPC
// ---------------------------------------------------------------------------------------------

export const ESTADOS_DESAFIO = ["proximo", "en_curso", "cerrando", "terminado"] as const;
export type EstadoDesafio = (typeof ESTADOS_DESAFIO)[number];

const numero = z.coerce.number();

const desafioSchema = z.object({
  id: z.string(),
  titulo: z.string(),
  descripcion: z.string().nullable(),
  tipo: tipoDesafioSchema,
  ejercicioId: z.string().nullable(),
  ejercicioNombre: z.string().nullable(),
  objetivo: numero,
  inicio: z.string(),
  fin: z.string(),
  rankingVisible: z.boolean(),
  estado: z.enum(ESTADOS_DESAFIO),
});

const desafioDeLaAppSchema = desafioSchema.extend({
  participantes: numero,
  participa: z.boolean(),
  progreso: numero.nullable(),
  posicion: numero.nullable(),
  alias: z.string().nullable(),
  aliasOculto: z.boolean(),
});
export type DesafioDeLaApp = z.output<typeof desafioDeLaAppSchema>;

const desafiosDeLaAppSchema = z.object({
  hoy: z.string(),
  ultimoAlias: z.string().nullable(),
  desafios: z.array(desafioDeLaAppSchema),
});
export type DesafiosDeLaApp = z.output<typeof desafiosDeLaAppSchema>;
export const desafiosDeLaAppDesdeServidor = (datos: unknown): DesafiosDeLaApp => desafiosDeLaAppSchema.parse(datos);

const desafioDelPanelSchema = desafioSchema.extend({
  participantes: numero,
  cumplieron: numero,
  mejor: numero.nullable(),
  bloqueado: z.boolean(),
});
export type DesafioDelPanel = z.output<typeof desafioDelPanelSchema>;

const desafiosDelPanelSchema = z.object({ hoy: z.string(), desafios: z.array(desafioDelPanelSchema) });
export type DesafiosDelPanel = z.output<typeof desafiosDelPanelSchema>;
export const desafiosDelPanelDesdeServidor = (datos: unknown): DesafiosDelPanel => desafiosDelPanelSchema.parse(datos);

const filaRankingSchema = z
  .object({ posicion: numero, alias: z.string().nullable(), progreso: numero, es_propia: z.boolean() })
  .transform((f) => ({ posicion: f.posicion, alias: f.alias, progreso: f.progreso, esPropia: f.es_propia }));
export type FilaRanking = z.output<typeof filaRankingSchema>;
export const rankingDesdeServidor = (filas: unknown): FilaRanking[] => z.array(filaRankingSchema).parse(filas);

const filaRankingPanelSchema = z.object({
  participacion: z.string(),
  posicion: numero,
  alias: z.string().nullable(),
  progreso: numero,
  total: numero,
});
export type FilaRankingPanel = z.output<typeof filaRankingPanelSchema>;
export const rankingPanelDesdeServidor = (filas: unknown): FilaRankingPanel[] =>
  z.array(filaRankingPanelSchema).parse(filas);

const filaLogroSchema = z.object({
  clave: z.string(),
  metrica: metricaLogroSchema,
  umbral: numero,
  avance: numero,
  obtenido_en: z.string().nullable(),
  visto_en: z.string().nullable(),
});

export interface Logro {
  clave: ClaveLogro;
  metrica: z.output<typeof metricaLogroSchema>;
  umbral: number;
  avance: number;
  obtenidoEn: string | null;
  vistoEn: string | null;
}

/** Un logro que esta versión no conoce se ignora: no tiene texto para mostrarlo. */
export function misLogrosDesdeServidor(filas: unknown): Logro[] {
  return z
    .array(filaLogroSchema)
    .parse(filas)
    .flatMap((f) =>
      esClaveLogro(f.clave)
        ? [
            {
              clave: f.clave,
              metrica: f.metrica,
              umbral: f.umbral,
              avance: f.avance,
              obtenidoEn: f.obtenido_en,
              vistoEn: f.visto_en,
            },
          ]
        : [],
    );
}
