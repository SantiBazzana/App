// C-25 (D8): respuestas JSON con CORS para las Edge Functions de la app.

import type { CodigoErrorTitular } from "../../../packages/shared/src/datos-titular/esquemas.ts";

export const encabezadosCors: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...encabezadosCors, "Content-Type": "application/json" },
  });
}

export function error(codigo: CodigoErrorTitular, estado: number): Response {
  return json({ error: { codigo } }, estado);
}

export function opciones(): Response {
  return new Response("ok", { headers: encabezadosCors });
}

/** Lee el cuerpo como JSON; si no es JSON válido devuelve `undefined` para que el esquema lo rechace. */
export async function leerJson(pedido: Request): Promise<unknown> {
  try {
    return await pedido.json();
  } catch {
    return undefined;
  }
}
