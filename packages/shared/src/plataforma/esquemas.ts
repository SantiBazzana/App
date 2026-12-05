import { z } from "zod";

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

export const cadenaNuevaSchema = z.object({
  nombre: texto(120),
  slug: slugSchema,
  planId: z.uuid(),
});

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
