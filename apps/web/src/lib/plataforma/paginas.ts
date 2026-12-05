import "server-only";
import { forbidden, notFound } from "next/navigation";
import type { Respuesta } from "./servicio";

/** En una página: el valor, o la página 403 / 404 (el resto de los errores va al límite de errores). */
export function obtener<T>(r: Respuesta<T>): T {
  if (r.ok) return r.valor;
  if (r.estado === 403) forbidden();
  if (r.estado === 404) notFound();
  throw new Error(r.error);
}
