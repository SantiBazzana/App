import type { Database } from "@app/shared";
import { createClient } from "@supabase/supabase-js";
import { almacenamientoSeguro } from "./almacenamiento-seguro";

// Regla dura 2: en la app solo va la clave pública (anon/publishable), protegida por RLS.
// Valores por defecto SOLO en desarrollo: la base local de Supabase (`pnpm db:start`) usa una
// URL y una clave pública de demo fijas, iguales en cualquier instalación local (no son secretas).
const URL_LOCAL = "http://127.0.0.1:54321";
const CLAVE_PUBLICA_LOCAL = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? (__DEV__ ? URL_LOCAL : undefined);
const clave = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? (__DEV__ ? CLAVE_PUBLICA_LOCAL : undefined);

if (!url || !clave) {
  throw new Error("Faltan EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY (ver .env.example).");
}

// Para pedidos con respuesta binaria (el PDF del informe), que `functions.invoke` no entrega bien.
export const URL_SUPABASE = url;
export const CLAVE_PUBLICA = clave;

export const supabase = createClient<Database>(url, clave, {
  auth: {
    storage: almacenamientoSeguro,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
