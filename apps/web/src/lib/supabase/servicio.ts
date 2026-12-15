import "server-only";
import type { Database } from "@app/shared";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";
import { crearCuentaSinContrasena } from "./cuenta-jefe";

/**
 * Service role (regla dura 2), solo servidor y con tres usos. Crear la cuenta de Auth de una persona del
 * equipo sin contraseña: el Jefe inicial (C-08) o quien se suma desde el panel (C-36, D7, solo después de
 * que la base respondió CUENTA_INEXISTENTE). Y el pedido y la respuesta del tutor de un menor (C-52, D1),
 * que no tiene sesión: sus RPC están cerradas a todo usuario y de tablas solo lee la marca de la cadena.
 * Y la página de un enlace compartido (C-31, D4), tampoco con sesión: una sola RPC que ya filtra, la marca
 * y la firma de las fotos que esa RPC devolvió.
 * `server-only` hace fallar el build si un componente de
 * cliente lo importa; la variable no lleva `NEXT_PUBLIC_`.
 */
export async function crearCuentaDeEquipo(datos: { email: string; nombre: string; apellido: string }): Promise<string> {
  const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!claveServicio) throw new Error("SERVICIO_SIN_CONFIGURAR");
  return crearCuentaSinContrasena({ url: supabaseUrl, claveServicio }, datos);
}

/** C-52: `lib/tutor` es el único que lo usa. */
export function clienteDeTutor(): SupabaseClient<Database> | null {
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return clave ? createClient<Database>(supabaseUrl, clave, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

/** C-31: lo usa `lib/compartido`, con las mismas condiciones que el del tutor. */
export const clienteDeCompartido = clienteDeTutor;

/** Nombre de C-08, se mantiene para el panel de plataforma. */
export const crearCuentaDeJefe = crearCuentaDeEquipo;

/** C-33: `lib/profesional` firma con él la dirección de las fotos que devolvió la lectura del profesional. */
export const clienteDeProfesional = clienteDeTutor;
