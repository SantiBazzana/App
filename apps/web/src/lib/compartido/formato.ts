import type { Informe } from "@app/shared";

/** Presentación del informe compartido (C-31). Los datos ya vienen en la fecha de la cadena. */
const fecha = (opciones: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...opciones });
  return (iso: string) => f.format(new Date(`${iso}T00:00:00Z`));
};
export const diaCorto = fecha({ day: "numeric", month: "numeric" });
const semana = fecha({ weekday: "short" });
export const diaConSemana = (iso: string) => `${semana(iso).replace(".", "")} ${diaCorto(iso)}`;
export const diaLargo = fecha({ day: "numeric", month: "numeric", year: "numeric" });

const numeros = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
export const numero = (n: number) => numeros.format(n);

type Serie = NonNullable<Informe["entrenamientos"][number]["ejercicios"][number]["mejor"]>;

/** «80 kg × 8», «12 reps», «45 s» o «1.200 m», según lo que la serie tenga. Kilos, no libras (regla dura 7). */
export function textoDeSerie(serie: Serie | null): string {
  if (!serie) return "—";
  const partes: string[] = [];
  if (serie.pesoKg != null && serie.pesoKg > 0) partes.push(`${numero(serie.pesoKg)} kg`);
  if (serie.reps != null) partes.push(partes.length ? `× ${serie.reps}` : `${serie.reps} reps`);
  if (serie.distanciaM != null && serie.distanciaM > 0) partes.push(`${numero(serie.distanciaM)} m`);
  if (serie.duracionS != null && serie.duracionS > 0) partes.push(`${numero(serie.duracionS)} s`);
  return partes.join(" ") || "—";
}
