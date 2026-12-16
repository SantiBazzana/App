import { textos } from "@/i18n/es-AR";
import { conVariables } from "./formato";

/** Códigos de error de las acciones de plataforma → estado HTTP y mensaje (design D2 y D13). */

export type EstadoHttp = 400 | 403 | 404 | 409 | 500;

const PROHIBIDOS = new Set(["SIN_PERMISO", "SIN_SESION"]);
const CONFLICTOS = new Set([
  "SLUG_EN_USO",
  "MEMBRESIA_EXISTENTE",
  "YA_ERA_MIEMBRO",
  "ULTIMO_JEFE_ADMIN",
  "NO_ES_JEFE_ADMIN",
  "CADENA_SUSPENDIDA",
  "SEDE_CERRADA",
  "SEDE_DE_OTRA_CADENA",
  "INVITACION_NO_ENVIABLE",
  "YA_ASIGNADA",
  "DESAFIO_BLOQUEADO",
  "NOMBRE_EN_USO",
  "TIPO_EN_USO",
  "ESTADO_INVALIDO",
  "PLAZO_NO_VENCIDO",
  "BORRADO_INICIADO",
  "BORRADO_NO_INICIADO",
]);
const DEL_SERVIDOR = new Set(["DESCONOCIDO", "MAILS_SIN_CONFIGURAR", "SERVICIO_SIN_CONFIGURAR", "MAIL_RECHAZADO"]);

export function estadoDeCodigo(codigo: string): EstadoHttp {
  if (PROHIBIDOS.has(codigo)) return 403;
  if (codigo.endsWith("_INEXISTENTE")) return 404;
  if (CONFLICTOS.has(codigo)) return 409;
  if (DEL_SERVIDOR.has(codigo)) return 500;
  return 400;
}

type CodigoConocido = keyof typeof textos.plataforma.errores;

function esConocido(codigo: string): codigo is CodigoConocido {
  return Object.hasOwn(textos.plataforma.errores, codigo);
}

/** `detalle` completa la llave {motivo} de los mensajes que la tienen (p. ej. MAIL_RECHAZADO). */
export function mensajeDeError(codigo: string, detalle?: string): string {
  const mensaje = esConocido(codigo) ? textos.plataforma.errores[codigo] : textos.plataforma.errores.DESCONOCIDO;
  return conVariables(mensaje, { motivo: detalle ?? textos.plataforma.sinDetalle });
}

/** Código estable de un error de PostgREST, de Storage o de un `Error`. Un 42501 (privilegios) es `SIN_PERMISO`. */
export function codigoDe(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    if ("code" in error && error.code === "42501") return "SIN_PERMISO";
    if ("message" in error && typeof error.message === "string" && /^[A-Z][A-Z_]+$/.test(error.message)) return error.message;
  }
  return "DESCONOCIDO";
}
