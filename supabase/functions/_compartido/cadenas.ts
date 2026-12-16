// C-54: lo común de `exportar-cadena` y `borrar-cadena`, que solo usa la superadministradora.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../../../packages/shared/src/database.types.ts";
import { variable } from "./clientes.ts";
import { json, leerJson } from "./respuestas.ts";

/** Cliente con la sesión de quien llama: la base controla el rol y firma el registro con su id. */
export function clienteUsuario(pedido: Request): SupabaseClient<Database> {
  return createClient<Database>(variable("SUPABASE_URL"), variable("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: pedido.headers.get("Authorization") ?? "" } },
  });
}

const cuerpoSchema = z.object({ gimnasioId: z.uuid() });

export async function gimnasioDelPedido(pedido: Request): Promise<string | null> {
  const cuerpo = cuerpoSchema.safeParse(await leerJson(pedido));
  return cuerpo.success ? cuerpo.data.gimnasioId : null;
}

const ESTADOS: Record<string, number> = {
  SIN_PERMISO: 403,
  CADENA_INEXISTENTE: 404,
  ESTADO_INVALIDO: 409,
  BORRADO_NO_INICIADO: 409,
};

/** El código de dominio que levantó la base, si es uno de los esperados. */
export function codigoDeBase(mensaje: string): { codigo: string; estado: number } | null {
  const codigo = Object.keys(ESTADOS).find((c) => mensaje.includes(c));
  return codigo ? { codigo, estado: ESTADOS[codigo] ?? 400 } : null;
}

export function errorPlataforma(codigo: string, estado: number): Response {
  return json({ error: { codigo } }, estado);
}
