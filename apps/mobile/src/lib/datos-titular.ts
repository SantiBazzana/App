import {
  errorFuncionSchema,
  PALABRA_BORRAR,
  respuestaBorrarCuentaSchema,
  respuestaExportarDatosSchema,
  type CodigoErrorTitular,
  type RespuestaBorrarCuenta,
  type RespuestaExportarDatos,
  type Rol,
} from "@app/shared";
import type { z } from "zod";
import { t } from "@/i18n/t";
import type { ResultadoAuth } from "@/lib/autenticacion";
import type { TipoErrorAuth } from "@/lib/errores-auth";
import { supabase } from "@/lib/supabase";

/**
 * Exportar mis datos y borrar mi cuenta (C-25, D7). La app solo pide: las Edge Functions validan la
 * sesión, el reingreso reciente y la palabra "BORRAR" (la app no es la fuente de verdad).
 */
export type ErrorTitular = CodigoErrorTitular | "SIN_CONEXION";
export type Resultado<T> = { ok: true; datos: T } | { ok: false; codigo: ErrorTitular };

interface ErrorDeFuncion {
  name?: string;
  context?: { json?: () => Promise<unknown> };
}

async function codigoDeError(error: unknown): Promise<ErrorTitular> {
  const e = (error ?? {}) as ErrorDeFuncion;
  if (e.name === "FunctionsFetchError") return "SIN_CONEXION";
  if (e.name === "FunctionsHttpError" && typeof e.context?.json === "function") {
    try {
      const cuerpo = errorFuncionSchema.safeParse(await e.context.json());
      if (cuerpo.success) return cuerpo.data.error.codigo;
    } catch {
      // Cuerpo que no es JSON: se trata como error interno.
    }
  }
  return "ERROR_INTERNO";
}

async function llamar<T>(funcion: string, cuerpo: object, esquema: z.ZodType<T>): Promise<Resultado<T>> {
  try {
    const { data, error } = await supabase.functions.invoke(funcion, { body: cuerpo });
    if (error) return { ok: false, codigo: await codigoDeError(error) };
    const respuesta = esquema.safeParse(data);
    return respuesta.success ? { ok: true, datos: respuesta.data } : { ok: false, codigo: "ERROR_INTERNO" };
  } catch {
    return { ok: false, codigo: "SIN_CONEXION" };
  }
}

export function exportarMisDatos(gimnasioId: string): Promise<Resultado<RespuestaExportarDatos>> {
  return llamar("exportar-mis-datos", { gimnasioId }, respuestaExportarDatosSchema);
}

export function borrarMiCuenta(gimnasioId: string, confirmacion: string): Promise<Resultado<RespuestaBorrarCuenta>> {
  return llamar("borrar-mi-cuenta", { gimnasioId, confirmacion }, respuestaBorrarCuentaSchema);
}

export function mensajeDeErrorTitular(codigo: ErrorTitular): string {
  return t(`datosTitular.errores.${codigo}`);
}

/** El botón de borrar se habilita solo con "BORRAR" exacto (el servidor lo vuelve a verificar). */
export const confirmacionValida = (texto: string): boolean => texto === PALABRA_BORRAR;

/** Personal de la cadena (D5): cualquier rol distinto de socio impide borrar. */
export function rolDePersonal(roles: readonly Rol[]): Rol | null {
  return roles.find((r) => r !== "socio") ?? null;
}

export type MetodoDeIngreso = "email" | "google" | "apple";

/** Con qué entró la persona, para pedirle el mismo reingreso (D6). */
export function metodoDeIngreso(usuario: { app_metadata?: { provider?: unknown } } | null | undefined): MetodoDeIngreso {
  const proveedor = usuario?.app_metadata?.provider;
  return proveedor === "google" || proveedor === "apple" ? proveedor : "email";
}

export type ResultadoReingreso = { ok: true } | { ok: false; error: TipoErrorAuth | "otra-cuenta" };

/**
 * Reingreso para borrar (D6): renueva `last_sign_in_at`. Si la persona elige otra cuenta (Google o
 * Apple), se vuelve a la sesión anterior y no se sigue.
 */
export async function reingresar(usuarioId: string, accion: () => Promise<ResultadoAuth>): Promise<ResultadoReingreso> {
  const {
    data: { session: anterior },
  } = await supabase.auth.getSession();
  const r = await accion();
  if (!r.ok) return r;
  if (r.siguiente) return { ok: false, error: "desconocido" };
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.user.id === usuarioId) return { ok: true };
  if (anterior) {
    await supabase.auth.setSession({ access_token: anterior.access_token, refresh_token: anterior.refresh_token });
  }
  return { ok: false, error: "otra-cuenta" };
}
