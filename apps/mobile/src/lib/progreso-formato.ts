import { fechaLocal, formatearDuracion, mostrarDistancia, type SerieParaMetricas, type TipoEjercicio, type UnidadPeso } from "@app/shared";
import { t } from "@/i18n/t";
import { formatearPeso } from "./formato";

/** Textos del progreso (C-18). Solo presentación: los valores llegan en kg, segundos y metros. */

export type MetricaSemanal = "duracion" | "volumen" | "reps";

export const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

export function duracionLegible(segundos: number): string {
  const minutos = Math.round(segundos / 60);
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h > 0 ? t("progreso.horas", { h, m }) : t("progreso.minutos", { m });
}

export function valorSemanal(metrica: MetricaSemanal, valor: number, unidad: UnidadPeso): string {
  if (metrica === "duracion") return duracionLegible(valor);
  if (metrica === "volumen") return formatearPeso(valor, unidad);
  return entero.format(valor);
}

/** "3/12": día y mes en hora local. */
export function diaYMes(iso: string, zona: string): string {
  const [, mes, dia] = fechaLocal(new Date(iso), zona).split("-");
  return `${Number(dia)}/${Number(mes)}`;
}

/** "hoy", "ayer" o "26/11". */
export function cuandoFue(iso: string, ahora: Date, zona: string): string {
  const fecha = fechaLocal(new Date(iso), zona);
  if (fecha === fechaLocal(ahora, zona)) return t("progreso.hoy");
  if (fecha === fechaLocal(new Date(ahora.getTime() - 86_400_000), zona)) return t("progreso.ayer");
  return diaYMes(iso, zona);
}

/** Una serie en pocas palabras, según los datos que registra el tipo de ejercicio. */
export function textoDeSerie(tipo: TipoEjercicio, serie: Partial<SerieParaMetricas>, unidad: UnidadPeso): string {
  const reps = serie.reps ?? 0;
  switch (tipo) {
    case "peso_reps":
    case "peso_corporal_lastre":
    case "peso_corporal_asistido":
      return t("historial.serieDe", { peso: formatearPeso(serie.pesoKg ?? 0, unidad), reps });
    case "reps_peso_corporal":
      return t("resumen.reps", { n: reps });
    case "duracion":
      return formatearDuracion(serie.duracionS ?? 0);
    case "duracion_peso":
      return `${formatearPeso(serie.pesoKg ?? 0, unidad)} · ${formatearDuracion(serie.duracionS ?? 0)}`;
    case "distancia_duracion":
      return `${t("resumen.km", { n: decimal.format(mostrarDistancia(serie.distanciaM ?? 0)) })} · ${formatearDuracion(serie.duracionS ?? 0)}`;
    case "peso_distancia":
      return `${formatearPeso(serie.pesoKg ?? 0, unidad)} · ${t("resumen.km", { n: decimal.format(mostrarDistancia(serie.distanciaM ?? 0)) })}`;
  }
}
