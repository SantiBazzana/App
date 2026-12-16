/** Formato de fechas y textos del panel de plataforma (es-AR, hora de Argentina). */

const ZONA = "America/Argentina/Buenos_Aires";

/** "{n} de {max}" → "12 de 100". Una variable que falta deja la llave a la vista. */
export function conVariables(texto: string, variables: Readonly<Record<string, string | number>>): string {
  return texto.replace(/\{(\w+)\}/g, (llave, nombre: string) =>
    Object.hasOwn(variables, nombre) ? String(variables[nombre]) : llave,
  );
}

const partes = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, ...opciones });
const sinPunto = (s: string) => s.replace(/\./g, "");

/** "4 ene 2027" */
export function fechaCorta(valor: string | Date): string {
  const p = partes({ day: "numeric", month: "short", year: "numeric" }).formatToParts(new Date(valor));
  const de = (tipo: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === tipo)?.value ?? "";
  return `${de("day")} ${sinPunto(de("month"))} ${de("year")}`;
}

/** "15 de enero" */
export function fechaDiaMes(valor: string | Date): string {
  return partes({ day: "numeric", month: "long" }).format(new Date(valor));
}

/** "5 dic 2026, 10:42" */
export function fechaHora(valor: string | Date): string {
  const hora = partes({ hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(valor));
  return `${fechaCorta(valor)}, ${hora}`;
}

/** Espera entre dos mails a la misma persona (la base aplica la misma regla en `preparar_reenvio`). */
export const MINUTOS_ENTRE_MAILS = 10;

export function minutosParaReenviar(enviadaEn: string | null, ahora = new Date()): number {
  if (!enviadaEn) return 0;
  const faltan = MINUTOS_ENTRE_MAILS - (ahora.getTime() - new Date(enviadaEn).getTime()) / 60_000;
  return faltan > 0 ? Math.ceil(faltan) : 0;
}
