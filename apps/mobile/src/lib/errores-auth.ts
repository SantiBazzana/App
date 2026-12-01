import { tipoDeErrorAuth, type TipoErrorAuth } from "@app/shared";
import { t } from "@/i18n/t";

// La clasificación de errores es común a la app y al panel (@app/shared); acá solo van los textos.
export type { TipoErrorAuth };
export const tipoDeError = tipoDeErrorAuth;

const CLAVE = {
  credenciales: "erroresAuth.credenciales",
  "sin-verificar": "erroresAuth.sinVerificar",
  codigo: "erroresAuth.codigo",
  limite: "erroresAuth.limite",
  "contrasena-debil": "erroresAuth.contrasenaDebil",
  red: "erroresAuth.red",
  desconocido: "erroresAuth.desconocido",
} as const;

/** Texto para mostrar. "cancelado" no se muestra (la persona cerró la ventana). */
export function mensajeDeError(tipo: TipoErrorAuth): string {
  return tipo === "cancelado" ? "" : t(CLAVE[tipo]);
}
