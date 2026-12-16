import { z } from "zod";

/**
 * Baja y borrado definitivo de una cadena (C-54). La base aplica el plazo con
 * `privado.dias_antes_de_borrar_cadena()`, que tiene que valer lo mismo.
 */
export const DIAS_ANTES_DE_BORRAR_CADENA = 30;

const UN_DIA = 86_400_000;

export function borrableDesde(bajaEn: Date): Date {
  return new Date(bajaEn.getTime() + DIAS_ANTES_DE_BORRAR_CADENA * UN_DIA);
}

export function diasParaBorrar(bajaEn: Date, ahora: Date): number {
  return Math.max(0, Math.ceil((borrableDesde(bajaEn).getTime() - ahora.getTime()) / UN_DIA));
}

export const ETAPAS_BORRADO = ["archivos", "personas", "cadena", "cuentas", "terminado"] as const;
export type EtapaBorrado = (typeof ETAPAS_BORRADO)[number];

const cantidad = z.number().int().min(0);

export const resumenBorradoSchema = z.object({
  socios: cantidad,
  personal: cantidad,
  cuentas: cantidad,
  conOtraCadena: cantidad,
  archivos: cantidad,
});
export type ResumenBorrado = z.infer<typeof resumenBorradoSchema>;

export const avanceBorradoSchema = z.object({
  etapa: z.enum(ETAPAS_BORRADO),
  iniciadoEn: z.string(),
  terminadoEn: z.string().nullable(),
  archivosTotal: cantidad,
  archivosBorrados: cantidad,
  personasTotal: cantidad,
  personasHechas: cantidad,
  cuentasTotal: cantidad,
  cuentasBorradas: cantidad,
  ultimoError: z.string().nullable(),
});
export type AvanceBorrado = z.infer<typeof avanceBorradoSchema>;

/** Porcentaje para la barra: 100 solo cuando terminó. */
export function porcentajeBorrado(a: AvanceBorrado): number {
  if (a.etapa === "terminado") return 100;
  const total = a.archivosTotal + a.personasTotal + a.cuentasTotal;
  if (total === 0) return 0;
  // Los archivos, las personas y las cuentas pesan según la cantidad de cada uno.
  const hecho = Math.min(a.archivosBorrados, a.archivosTotal) + a.personasHechas + a.cuentasBorradas;
  return Math.min(99, Math.round((hecho / total) * 100));
}
