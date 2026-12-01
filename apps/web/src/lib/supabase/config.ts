// Conexión pública a Supabase del panel (regla dura 2: solo la clave pública; nunca la service role).
// En desarrollo, sin variables, apunta a la base local de `supabase start` (valores públicos locales).
const URL_LOCAL = "http://127.0.0.1:54321";
const CLAVE_PUBLICA_LOCAL = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const enDesarrollo = process.env.NODE_ENV !== "production";

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? (enDesarrollo ? URL_LOCAL : "");
export const supabaseClave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? (enDesarrollo ? CLAVE_PUBLICA_LOCAL : "");

if (!supabaseUrl || !supabaseClave) {
  throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY (ver .env.example).");
}
