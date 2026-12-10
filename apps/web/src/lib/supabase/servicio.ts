import "server-only";
import { supabaseUrl } from "./config";
import { crearCuentaSinContrasena } from "./cuenta-jefe";

/**
 * Service role, design D3 de C-08 (regla dura 2): solo servidor y un único uso, crear la cuenta de Auth
 * de una persona del equipo sin contraseña: el Jefe inicial (C-08) o quien se suma desde el panel (C-36,
 * D7, solo después de que la base respondió CUENTA_INEXISTENTE). Ni lecturas ni escrituras de tablas. `server-only` hace fallar el build si un componente de
 * cliente lo importa; la variable no lleva `NEXT_PUBLIC_`.
 */
export async function crearCuentaDeEquipo(datos: { email: string; nombre: string; apellido: string }): Promise<string> {
  const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!claveServicio) throw new Error("SERVICIO_SIN_CONFIGURAR");
  return crearCuentaSinContrasena({ url: supabaseUrl, claveServicio }, datos);
}

/** Nombre de C-08, se mantiene para el panel de plataforma. */
export const crearCuentaDeJefe = crearCuentaDeEquipo;
