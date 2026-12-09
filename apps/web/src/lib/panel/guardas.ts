import { forbidden, redirect } from "next/navigation";
import type { ContextoDelPanel } from "./contexto";
import { puedeVer, type IdSeccion } from "./secciones";

type ContextoOk = Extract<ContextoDelPanel, { acceso: "ok" }>;
export type Permiso = { ok: true } | { ok: false; codigo: "SIN_PERMISO" };

/** ¿La sección corresponde a los roles de la persona en esta cadena? (design D3, capa 3). */
export function permisoDeSeccion(ctx: ContextoDelPanel, seccion: IdSeccion): Permiso {
  return ctx.acceso === "ok" && puedeVer(ctx.roles, seccion) ? { ok: true } : { ok: false, codigo: "SIN_PERMISO" };
}

/** Página que muestra el aviso de cadena suspendida (el layout nunca deja de renderizar a sus hijos). */
export const rutaSuspendida = (slug: string) => `/panel/${slug}/suspendida`;

/**
 * Para páginas del panel: devuelve el contexto, lleva al aviso si la cadena está suspendida o responde
 * 403 con `forbidden()`. Las Server Actions usan `permisoDeSeccion` y devuelven `SIN_PERMISO`.
 */
export function exigirSeccion(ctx: ContextoDelPanel, seccion: IdSeccion): ContextoOk {
  if (ctx.acceso === "suspendida") redirect(rutaSuspendida(ctx.cadena.slug));
  if (ctx.acceso !== "ok" || !puedeVer(ctx.roles, seccion)) forbidden();
  return ctx;
}
