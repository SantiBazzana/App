import { RIESGO_POR_PAGINA, TRAMOS_RIESGO, type TramoRiesgo } from "@app/shared";
import { z } from "zod";
import { textos } from "@/i18n/es-AR";
import { numero } from "./desafios-formato";

/** Textos de fechas y números, y filtros en la URL, de la sección Métricas (C-42). */

const t = textos.panel.metricas;
/** Tope de filas en una pantalla; el servicio las pide de a 200, que es lo que corta la RPC. */
export const MAXIMO_EN_LISTA = 2000;

const partes = (fecha: string) => fecha.split("-").map(Number) as [number, number, number];
export const diaMes = (fecha: string) => {
  const [, m, d] = partes(fecha);
  return `${d}/${m}`;
};
export const fechaCorta = (fecha: string) => `${diaMes(fecha)}/${partes(fecha)[0]}`;
export const franja = (desde: number) => t.franja(desde, desde + 2);
export const conSigno = (diferencia: number) =>
  diferencia === 0 ? t.igualQueLaAnterior : (diferencia > 0 ? t.masQueLaAnterior : t.menosQueLaAnterior)(numero(Math.abs(diferencia)));

/** Cuatro pasos redondos desde cero que cubren el máximo. */
export function escalaDelEje(maximo: number): number[] {
  const bruto = Math.max(maximo, 4) / 4;
  const orden = 10 ** Math.floor(Math.log10(bruto));
  const paso = ([1, 2, 2.5, 5, 10].find((m) => m * orden >= bruto && Number.isInteger(m * orden)) ?? 10) * orden;
  return [0, 1, 2, 3, 4].map((i) => i * paso);
}

export interface FiltrosDeMetricas {
  sedeId: string | null;
  tramo: TramoRiesgo | null;
  /** Cuántas filas de la lista mostrar. */
  hasta: number;
}

type Parametros = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export function filtrosDeMetricas(p: Parametros): FiltrosDeMetricas {
  const sede = z.guid().safeParse(uno(p.sede));
  const ver = Number(uno(p.ver));
  return {
    sedeId: sede.success ? sede.data : null,
    tramo: TRAMOS_RIESGO.find((x) => x === uno(p.tramo)) ?? null,
    hasta: Number.isInteger(ver) ? Math.min(Math.max(ver, RIESGO_POR_PAGINA), MAXIMO_EN_LISTA) : RIESGO_POR_PAGINA,
  };
}

const conConsulta = (ruta: string, valores: Record<string, string | null>) => {
  const q = new URLSearchParams(Object.entries(valores).filter((e): e is [string, string] => !!e[1]));
  return q.size ? `${ruta}?${q.toString()}` : ruta;
};

export const urlDeMetricas = (slug: string, sedeId: string | null) => conConsulta(`/panel/${slug}/metricas`, { sede: sedeId });

export const urlDeRiesgo = (slug: string, f?: Partial<FiltrosDeMetricas>) =>
  conConsulta(`/panel/${slug}/metricas/riesgo`, {
    sede: f?.sedeId ?? null,
    tramo: f?.tramo ?? null,
    ver: f?.hasta && f.hasta > RIESGO_POR_PAGINA ? String(f.hasta) : null,
  });
