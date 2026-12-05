import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";

/**
 * Crea la cuenta de Auth del Jefe inicial (design D5), confirmada y sin contraseña elegida.
 * Recibe la service role por parámetro: la lee `servicio.ts` (solo servidor). Nunca importar desde el cliente.
 */
export async function crearCuentaSinContrasena(
  conexion: { url: string; claveServicio: string },
  datos: { email: string; nombre: string; apellido: string },
): Promise<string> {
  const admin = createClient<Database>(conexion.url, conexion.claveServicio, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.auth.admin.createUser({
    email: datos.email,
    email_confirm: true,
    user_metadata: { nombre: datos.nombre, apellido: datos.apellido },
    // Marca para "Falta crear la contraseña" (admin_plataforma_jefes); la persona no puede editarla.
    app_metadata: { creado_por_plataforma: true },
  });
  if (error || !data.user) throw error ?? new Error("DESCONOCIDO");
  return data.user.id;
}
