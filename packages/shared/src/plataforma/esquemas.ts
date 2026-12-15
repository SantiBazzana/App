import { z } from "zod";
import { normalizarCodigoBarras } from "../alimentos/codigo-barras";
import { categoriaAlimentoSchema, equipamientoSchema, musculoSchema, tipoEjercicioSchema } from "../dominio/enums";

/** Esquemas de las acciones de la plataforma (C-08). La base vuelve a validar todo (D2). */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const texto = (max: number) => z.string().trim().min(1).max(max);
const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

/** Slug sugerido a partir del nombre: sin tildes, minúsculas y guiones. */
export function sugerirSlug(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export const slugSchema = z.string().trim().max(60).regex(SLUG);

/** Tope fijo de análisis de comidas con IA por socio y por día, igual para todas las cadenas (C-44, D1). */
export const ANALISIS_IA_POR_SOCIO_DIA = 3;

export const cadenaNuevaSchema = z.object({
  nombre: texto(120),
  slug: slugSchema,
  ia: z.boolean().default(false),
});

/** Confirmación de la baja de una cadena: hay que escribir su identificador (C-44, D2). */
export function confirmaBaja(slug: string, escrito: string): boolean {
  return slug !== "" && escrito.trim() === slug;
}

// Catálogo global (C-44, D3). Mismos límites que las tablas `ejercicio` y `alimento`.
const textoLibre = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

export const ejercicioGlobalSchema = z
  .object({
    nombre: texto(80),
    equipamiento: equipamientoSchema,
    musculoPrimario: musculoSchema,
    musculosSecundarios: z.array(musculoSchema).default([]),
    tipo: tipoEjercicioSchema,
    instrucciones: textoLibre(4000).default(null),
    erroresComunes: textoLibre(4000).default(null),
  })
  .refine((e) => !e.musculosSecundarios.includes(e.musculoPrimario), { path: ["musculosSecundarios"] })
  .refine((e) => new Set(e.musculosSecundarios).size === e.musculosSecundarios.length, { path: ["musculosSecundarios"] });

const sinAcentos = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const macro = (max: number) => z.coerce.number().min(0).max(max);
const macroOpcional = (max: number) =>
  z.preprocess((v) => (v === "" || v === null || v === undefined ? undefined : v), z.coerce.number().min(0).max(max).optional());

export const porcionGlobalSchema = z.object({
  nombre: texto(40),
  gramos: z.coerce.number().gt(0).max(5000),
});

/** C-45: el código del envase; vacío es sin código y UPC-A/UPC-E se guardan como EAN (el dígito verificador se comprueba). */
const codigoBarrasGlobal = z
  .string()
  .trim()
  .default("")
  .transform((valor, ctx) => {
    if (valor === "") return null;
    const codigo = normalizarCodigoBarras(valor);
    if (!codigo) ctx.addIssue({ code: "custom", message: "CODIGO_INVALIDO" });
    return codigo;
  });

export const alimentoGlobalSchema = z
  .object({
    nombre: texto(120),
    marca: textoLibre(80).default(null),
    categoria: categoriaAlimentoSchema,
    kcal: macro(900),
    proteinas: macro(100),
    carbohidratos: macro(100),
    grasas: macro(100),
    fibra: macroOpcional(100),
    azucares: macroOpcional(100),
    sodioMg: macroOpcional(100000),
    codigoBarras: codigoBarrasGlobal,
    sinonimos: z.array(z.string().trim().min(1).max(60)).max(10).default([]),
    porciones: z.array(porcionGlobalSchema).max(20).default([]),
  })
  .refine((a) => new Set(a.porciones.map((p) => sinAcentos(p.nombre))).size === a.porciones.length, { path: ["porciones"] });

/** Email exacto para buscar el historial de consentimientos de una persona (C-44, D4). */
export const emailDeConsentimientoSchema = z.string().trim().toLowerCase().pipe(z.email());

export const marcaSchema = z.object({
  nombre: texto(120),
  nombreApp: opcional(30),
  colorAcento: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^#[0-9a-f]{6}$/),
});

export const sedeNuevaSchema = z.object({
  nombre: texto(80),
  direccion: opcional(200),
});

export const jefeInicialSchema = z.object({
  nombre: texto(80),
  apellido: texto(80),
  email: z.string().trim().toLowerCase().pipe(z.email()),
});

export const ROLES_INVITABLES = ["socio", "entrenador", "admin_sede"] as const;

export const invitacionPlataformaSchema = z.object({
  rol: z.enum(ROLES_INVITABLES),
  sedeId: z.uuid(),
  usos: z.coerce.number().int().min(1).max(100000),
  dias: z.coerce.number().int().min(1).max(365),
});

/** Estados de una persona de un lote (los calcula la base, D9). */
export const ESTADOS_INVITACION_LOTE = ["sumada", "pendiente", "sin_enviar", "error_envio", "vencida", "revocada"] as const;
export type EstadoInvitacionLote = (typeof ESTADOS_INVITACION_LOTE)[number];

export type ResumenLote = Record<EstadoInvitacionLote, number> & { total: number; porcentajeSumadas: number };

/** Totales del avance de un lote. */
export function resumenLote(personas: readonly { estado: EstadoInvitacionLote }[]): ResumenLote {
  const resumen: ResumenLote = {
    total: personas.length,
    sumada: 0,
    pendiente: 0,
    sin_enviar: 0,
    error_envio: 0,
    vencida: 0,
    revocada: 0,
    porcentajeSumadas: 0,
  };
  for (const { estado } of personas) resumen[estado] += 1;
  resumen.porcentajeSumadas = resumen.total === 0 ? 0 : Math.round((resumen.sumada / resumen.total) * 100);
  return resumen;
}
