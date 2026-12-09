// C-26: valores de la pila local de Supabase (los de `supabase start`, nunca los de un proyecto real).
// Se pueden pisar con variables de entorno para apuntar a otra pila local.

export const SUPABASE_URL = process.env.E2E_SUPABASE_URL ?? "http://127.0.0.1:54321";
export const CLAVE_PUBLICA = process.env.E2E_SUPABASE_CLAVE_PUBLICA ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
export const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";
export const PUERTO_APP = Number(process.env.E2E_PUERTO_APP ?? 8090);
/** Carpeta donde queda la web exportada de la app (ignorada por git). */
export const CARPETA_APP = new URL("./.app-web/", import.meta.url);
/** Puerto del panel web en las pruebas del panel (C-35). */
export const PUERTO_PANEL = Number(process.env.E2E_PUERTO_PANEL ?? 3100);
