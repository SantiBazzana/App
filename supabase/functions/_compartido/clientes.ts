// C-25 (D8): cliente de servicio y usuario del pedido. La service role key solo existe acá, en el
// servidor (regla dura 2); Supabase inyecta SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.

import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Database } from "../../../packages/shared/src/database.types.ts";

export type ClienteServicio = SupabaseClient<Database>;

export function variable(nombre: string): string {
  const valor = Deno.env.get(nombre);
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}`);
  return valor;
}

export function clienteServicio(): ClienteServicio {
  return createClient<Database>(variable("SUPABASE_URL"), variable("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** El usuario dueño del token del pedido, validado contra Auth (no alcanza con decodificar el JWT). */
export async function usuarioDelPedido(pedido: Request, servicio: ClienteServicio): Promise<User | null> {
  const encabezado = pedido.headers.get("Authorization") ?? "";
  const token = encabezado.startsWith("Bearer ") ? encabezado.slice("Bearer ".length) : "";
  if (!token) return null;
  const { data, error } = await servicio.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}
