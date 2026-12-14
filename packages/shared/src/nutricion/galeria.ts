import { z } from "zod";
import type { FechaISO } from "./edad";
import { sumarDias } from "./historial";

/** Galería "Mis comidas" (C-30, design D3 y D5): filtro por fechas y edición de hora y nota. */

export type FiltroFechas =
  | { tipo: "todas" }
  /** Últimos 7 días, contando hoy. */
  | { tipo: "semana" }
  /** Últimos 30 días, contando hoy. */
  | { tipo: "mes" }
  | { tipo: "rango"; desde: FechaISO; hasta: FechaISO };

export interface RangoFechas {
  desde: FechaISO;
  hasta: FechaISO;
}

/** Fechas con las dos puntas incluidas; null si no hay que acotar. */
export function rangoDeFiltro(filtro: FiltroFechas, hoy: FechaISO): RangoFechas | null {
  switch (filtro.tipo) {
    case "todas":
      return null;
    case "semana":
      return { desde: sumarDias(hoy, -6), hasta: hoy };
    case "mes":
      return { desde: sumarDias(hoy, -29), hasta: hoy };
    case "rango":
      return { desde: filtro.desde, hasta: filtro.hasta };
  }
}

export type ErrorDeRango = "invalida" | "futura" | "al_reves";

/** `null` en una punta es una fecha que no se pudo leer. */
export function errorDeRango(desde: FechaISO | null, hasta: FechaISO | null, hoy: FechaISO): ErrorDeRango | null {
  if (!desde || !hasta) return "invalida";
  if (desde > hoy || hasta > hoy) return "futura";
  return desde > hasta ? "al_reves" : null;
}

export const NOTA_COMIDA_MAXIMO = 500;

const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;

/** Lo que se escribe en "Hora y nota": vacío es sin dato. */
export const edicionComidaSchema = z.object({
  hora: z
    .string()
    .trim()
    .refine((h) => h === "" || HORA.test(h))
    .transform((h) => (h === "" ? null : h.padStart(5, "0"))),
  nota: z
    .string()
    .trim()
    .max(NOTA_COMIDA_MAXIMO)
    .transform((n) => (n === "" ? null : n)),
});

export type EdicionComida = z.output<typeof edicionComidaSchema>;
