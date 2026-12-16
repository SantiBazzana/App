import { textos } from "@/i18n/es-AR";

/** Formatos de la sección Nutrición (C-55). Sin dependencias de servidor: los usa también el cliente. */

export type TipoDeDia = "todos" | "entreno" | "descanso";

/** "2026-12-02" o una marca de tiempo → "02/12". */
export function diaYMes(fecha: string): string {
  const [, mes = "", dia = ""] = fecha.slice(0, 10).split("-");
  return `${dia}/${mes}`;
}

/** Entero con separador de miles: 1890 → "1.890". */
export const entero = (n: number) => Math.round(n).toLocaleString("es-AR", { useGrouping: true });

/** Cuánto hace del último registro, en días de calendario. */
export function haceCuanto(fecha: string | null, hoy: string): string {
  const t = textos.panel.nutricion;
  if (!fecha) return t.sinRegistro;
  const dias = Math.round((Date.parse(hoy) - Date.parse(fecha)) / 86_400_000);
  if (dias <= 0) return t.hoy;
  return dias === 1 ? t.ayer : t.haceDias(dias);
}
