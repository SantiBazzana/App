import { t } from "@/i18n/t";

// Código de invitación (C-02): 8 caracteres de un alfabeto sin ambiguos (sin 0/O ni 1/I).
const FORMATO = /^[A-HJ-NP-Z2-9]{8}$/;

/** Mayúsculas, sin espacios ni guiones; null si no tiene el formato de un código. */
export function normalizarCodigo(texto: string): string | null {
  const limpio = texto.toUpperCase().replace(/[\s-]/g, "");
  return FORMATO.test(limpio) ? limpio : null;
}

/** El QR puede traer el código solo o el enlace `/invitacion/<código>` (spec "Escaneo del QR"). */
export function codigoDesdeQr(datos: string): string | null {
  const enlace = /\/invitacion\/([^/?#\s]+)/i.exec(datos);
  return normalizarCodigo(enlace?.[1] ?? datos);
}

export type ErrorCanje =
  | "INVITACION_INEXISTENTE"
  | "INVITACION_VENCIDA"
  | "INVITACION_AGOTADA"
  | "CADENA_SUSPENDIDA"
  | "DEMASIADOS_INTENTOS"
  | "RED";

const CLAVE = {
  INVITACION_INEXISTENTE: "canje.inexistente",
  INVITACION_VENCIDA: "canje.vencida",
  INVITACION_AGOTADA: "canje.agotada",
  CADENA_SUSPENDIDA: "canje.suspendida",
  DEMASIADOS_INTENTOS: "canje.demasiadosIntentos",
  RED: "canje.red",
} as const;

export function mensajeDeCanje(error: ErrorCanje): string {
  return t(CLAVE[error]);
}

export const ERRORES_CANJE = Object.keys(CLAVE) as ErrorCanje[];
