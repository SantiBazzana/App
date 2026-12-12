import { diasQueFaltan, sumarDias, type EstadoDesafio, type TipoDesafio } from "@app/shared";
import { textos } from "@/i18n/es-AR";

/**
 * Cómo se escriben los desafíos en el panel (C-41, mockups 1, 4, 5 y 7). Las fechas son de
 * calendario (`AAAA-MM-DD`, ya en la zona de la cadena): se formatean en UTC para no correrlas.
 * Sin dependencias del servidor: lo usa también el formulario.
 */

const t = textos.panel.desafios;

const formato = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...opciones });
const aFecha = (f: string) => new Date(`${f}T00:00:00Z`);

export const numero = (n: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(n);

/** "3 de enero" */
export const diaMes = (fecha: string) => formato({ day: "numeric", month: "long" }).format(aFecha(fecha));
const diaMesAnio = (fecha: string) => formato({ day: "numeric", month: "long", year: "numeric" }).format(aFecha(fecha));

export function rangoDeFechas(inicio: string, fin: string, conAnio = false): string {
  if (inicio.slice(0, 4) !== fin.slice(0, 4)) return t.rango(diaMesAnio(inicio), diaMesAnio(fin));
  const hasta = conAnio ? diaMesAnio(fin) : diaMes(fin);
  const desde = inicio.slice(0, 7) === fin.slice(0, 7) ? String(aFecha(inicio).getUTCDate()) : diaMes(inicio);
  return t.rango(desde, hasta);
}

/** "16 días", "20.000 kg", "4 semanas" */
export const unidadDe = (tipo: TipoDesafio, n: number) => t.cantidad[tipo](numero(n), n);

/** "16 días entrenados", "20.000 kg en Press de banca", "4 semanas seguidas" */
export function resumenDeObjetivo(d: { tipo: TipoDesafio; objetivo: number; ejercicioNombre: string | null }): string {
  return t.resumen[d.tipo](numero(d.objetivo), d.objetivo, d.ejercicioNombre ?? "");
}

/** El día en que el resultado queda fijo: 3 días después del último. */
export const fechaDeCierre = (fin: string) => sumarDias(fin, 3);

export function cuando(d: { estado: EstadoDesafio; inicio: string; fin: string }, hoy: string): string | null {
  switch (d.estado) {
    case "proximo":
      return t.empiezaEl(diaMes(d.inicio));
    case "en_curso":
      return t.faltan(diasQueFaltan(hoy, d.fin));
    case "cerrando":
      return t.cerrando(diaMes(fechaDeCierre(d.fin)));
    default:
      return null;
  }
}

export const GRUPOS = ["en_curso", "proximos", "terminados"] as const;
export type Grupo = (typeof GRUPOS)[number];

export const grupoDe = (estado: EstadoDesafio): Grupo =>
  estado === "proximo" ? "proximos" : estado === "terminado" ? "terminados" : "en_curso";

export function progresoContraObjetivo(progreso: number, objetivo: number, terminado: boolean): { cumplido: boolean; texto: string } {
  if (progreso >= objetivo) return { cumplido: true, texto: t.ranking.cumplido };
  const falta = Math.round((objetivo - progreso) * 10) / 10;
  return { cumplido: false, texto: (terminado ? t.ranking.faltaron : t.ranking.faltan)(numero(falta), falta) };
}
