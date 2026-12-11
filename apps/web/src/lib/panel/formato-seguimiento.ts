import { fechaLocal } from "@app/shared";
import { textos } from "@/i18n/es-AR";

/**
 * Formato de la ficha del socio (C-40): números, kilos, duraciones y fechas en la zona horaria de la
 * cadena. Las palabras vienen de i18n; acá solo se arman. Los valores siguen en kg y metros (regla 7).
 */

const f = textos.panel.seguimiento.formato;
const NUMERO = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const DIA_MS = 86_400_000;

export const numero = (n: number) => NUMERO.format(n);
export const kg = (n: number) => f.kg(numero(n));
export const metros = (n: number) => (n >= 1000 ? f.km(numero(n / 1000)) : f.metros(numero(n)));
export const numeroDeEje = (n: number) => (n >= 1000 ? f.miles(numero(n / 1000)) : numero(n));

export function duracion(segundos: number): string {
  const total = Math.max(0, Math.round(segundos));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return f.horas(h, m);
  if (m > 0) return f.minutos(m, s);
  return f.segundos(s);
}

const mayuscula = (s: string) => (s ? s[0]!.toLocaleUpperCase("es") + s.slice(1) : s);
const partes = (iso: string, zona: string, opciones: Intl.DateTimeFormatOptions) => {
  const p = new Intl.DateTimeFormat("es-AR", { timeZone: zona, ...opciones }).formatToParts(new Date(iso));
  return (tipo: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === tipo)?.value ?? "";
};

/** "Jue 10/12" */
export function diaCorto(iso: string, zona: string): string {
  const de = partes(iso, zona, { weekday: "short", day: "numeric", month: "numeric" });
  return `${mayuscula(de("weekday").replace(/\./g, ""))} ${de("day")}/${de("month")}`;
}

/** "Jueves 10/12 · 18:05" */
export function diaLargo(iso: string, zona: string): string {
  const de = partes(iso, zona, { weekday: "long", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
  return `${mayuscula(de("weekday"))} ${de("day")}/${de("month")} · ${de("hour")}:${de("minute")}`;
}

/** "Jue 10/12, 20:14" */
export function diaYHora(iso: string, zona: string): string {
  const de = partes(iso, zona, { hour: "2-digit", minute: "2-digit", hour12: false });
  return `${diaCorto(iso, zona)}, ${de("hour")}:${de("minute")}`;
}

/** Hoy, Ayer, Hace N días (hasta una semana) o el día corto, contando días locales. */
export function haceCuanto(iso: string, ahora: Date, zona: string): string {
  const dias = Math.round((Date.parse(fechaLocal(ahora, zona)) - Date.parse(fechaLocal(new Date(iso), zona))) / DIA_MS);
  if (dias <= 0) return f.hoy;
  if (dias === 1) return f.ayer;
  if (dias < 7) return f.haceDias(dias);
  return diaCorto(iso, zona);
}
