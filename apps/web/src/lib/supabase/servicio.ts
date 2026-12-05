import "server-only";
import { supabaseUrl } from "./config";
import { crearCuentaSinContrasena } from "./cuenta-jefe";

/**
 * Service role, design D3 (regla dura 2): solo servidor y un único uso, crear la cuenta de Auth del Jefe
 * inicial. Ni lecturas ni escrituras de tablas. `server-only` hace fallar el build si un componente de
 * cliente lo importa; la variable no lleva `NEXT_PUBLIC_`.
 */
export async function crearCuentaDeJefe(datos: { email: string; nombre: string; apellido: string }): Promise<string> {
  const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!claveServicio) throw new Error("SERVICIO_SIN_CONFIGURAR");
  return crearCuentaSinContrasena({ url: supabaseUrl, claveServicio }, datos);
}
