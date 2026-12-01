import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@app/shared";
import { supabaseClave, supabaseUrl } from "./config";

/** Cliente de Supabase para componentes del navegador (formularios de ingreso y recuperación). */
export function clienteNavegador() {
  return createBrowserClient<Database>(supabaseUrl, supabaseClave);
}
