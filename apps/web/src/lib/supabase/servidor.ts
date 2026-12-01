import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@app/shared";
import { cookies } from "next/headers";
import { supabaseClave, supabaseUrl } from "./config";

/** Cliente de Supabase para Server Components y Server Actions (sesión en cookies, D8). */
export async function clienteServidor() {
  const almacen = await cookies();
  return createServerClient<Database>(supabaseUrl, supabaseClave, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (aEscribir) => {
        try {
          aEscribir.forEach(({ name, value, options }) => almacen.set(name, value, options));
        } catch {
          // Desde un Server Component no se pueden escribir cookies: el proxy renueva la sesión.
        }
      },
    },
  });
}
