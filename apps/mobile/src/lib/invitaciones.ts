import AsyncStorage from "@react-native-async-storage/async-storage";
import { cliente } from "@/lib/cliente";
import { supabase } from "@/lib/supabase";
import { ERRORES_CANJE, normalizarCodigo, type ErrorCanje } from "./codigo-invitacion";

/**
 * Canje de invitaciones (C-07). La validación vive en la base (RPC canjear_invitacion, design D1);
 * acá solo se normaliza, se interpreta el resultado y se renueva la sesión para que el token
 * traiga la cadena nueva (D4).
 */
export type ResultadoCanje = { ok: true; yaEraMiembro: boolean } | { ok: false; error: ErrorCanje };

const CLAVE_PENDIENTE = "invitacion:pendiente";
const esErrorCanje = (v: unknown): v is ErrorCanje => typeof v === "string" && (ERRORES_CANJE as string[]).includes(v);

export async function canjearCodigo(texto: string): Promise<ResultadoCanje> {
  const codigo = normalizarCodigo(texto);
  if (!codigo) return { ok: false, error: "INVITACION_INEXISTENTE" };

  const { data, error } = await supabase.rpc("canjear_invitacion", { p_codigo: codigo, p_slug: cliente.slugCadena });
  if (error) {
    // Solo SIN_SESION y DEMASIADOS_INTENTOS llegan como excepción (D2).
    return { ok: false, error: esErrorCanje(error.message) ? error.message : "RED" };
  }
  const resultado = data?.[0]?.resultado;
  if (resultado === "OK" || resultado === "YA_ERA_MIEMBRO") {
    await supabase.auth.refreshSession();
    return { ok: true, yaEraMiembro: resultado === "YA_ERA_MIEMBRO" };
  }
  return { ok: false, error: esErrorCanje(resultado) ? resultado : "INVITACION_INEXISTENTE" };
}

/** Sin sesión, el código se guarda y se canjea al iniciar sesión (spec "Código antes de tener cuenta"). */
export async function guardarCodigoPendiente(texto: string): Promise<void> {
  const codigo = normalizarCodigo(texto);
  if (codigo) await AsyncStorage.setItem(CLAVE_PENDIENTE, codigo);
}

/** Canjea el código guardado, si hay, y lo borra (salga bien o mal). */
export async function canjearPendiente(): Promise<ResultadoCanje | null> {
  const codigo = await AsyncStorage.getItem(CLAVE_PENDIENTE);
  if (!codigo) return null;
  await AsyncStorage.removeItem(CLAVE_PENDIENTE);
  return canjearCodigo(codigo);
}

/** Canje automático de invitaciones individuales por email verificado (D6). */
export async function canjearPorEmail(): Promise<number> {
  const { data, error } = await supabase.rpc("canjear_invitaciones_por_email", { p_slug: cliente.slugCadena });
  const cantidad = !error && typeof data === "number" ? data : 0;
  if (cantidad > 0) await supabase.auth.refreshSession();
  return cantidad;
}

// --- Código de mostrador (D9) ---

export type SedeParaInvitar = { id: string; nombre: string };

/** Puede generar códigos de mostrador: Jefe de Administradores o admin de sede (no entrenadores, RN-AU-05). */
export const puedeInvitar = (roles: readonly string[]): boolean => roles.includes("jefe_admin") || roles.includes("admin_sede");

/**
 * Sedes para las que puede abrir un código: el Jefe, todas las activas de la cadena; el admin,
 * las suyas (asignadas y activas). La base vuelve a validar el permiso al abrirlo.
 */
export async function sedesParaInvitar(gimnasioId: string, usuarioId: string, roles: readonly string[]): Promise<SedeParaInvitar[]> {
  const ordenar = (s: SedeParaInvitar[]) => s.sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR"));
  if (roles.includes("jefe_admin")) {
    const { data } = await supabase.from("sede").select("id, nombre").eq("gimnasio_id", gimnasioId).eq("estado", "activa");
    return ordenar([...(data ?? [])]);
  }
  if (!roles.includes("admin_sede")) return [];
  const { data } = await supabase
    .from("membresia")
    .select("membresia_sede(baja_en, sede:sede_id(id, nombre, estado))")
    .eq("usuario_id", usuarioId)
    .eq("gimnasio_id", gimnasioId)
    .eq("rol", "admin_sede")
    .eq("estado", "activa");
  type Fila = { membresia_sede: { baja_en: string | null; sede: { id: string; nombre: string; estado: string } | null }[] };
  const sedes = ((data ?? []) as unknown as Fila[]).flatMap((f) =>
    f.membresia_sede.filter((ms) => !ms.baja_en && ms.sede?.estado === "activa").map((ms) => ({ id: ms.sede!.id, nombre: ms.sede!.nombre })),
  );
  return ordenar(sedes);
}

export async function abrirCodigoMostrador(sedeId: string): Promise<{ id: string; codigo: string }> {
  const { data, error } = await supabase.rpc("abrir_codigo_mostrador", { p_sede: sedeId });
  const fila = data?.[0];
  if (error || !fila) throw new Error(error?.message ?? "SIN_RESPUESTA");
  return { id: fila.id, codigo: fila.codigo };
}

export async function renovarCodigoMostrador(id: string): Promise<void> {
  await supabase.rpc("renovar_codigo_mostrador", { p_id: id });
}

export async function cerrarCodigoMostrador(id: string): Promise<void> {
  await supabase.rpc("cerrar_codigo_mostrador", { p_id: id });
}
