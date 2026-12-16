import { mailSumadoAlEquipo } from "@app/shared";
import { z } from "zod";
import { codigoDe } from "@/lib/plataforma/errores";
import {
  enviadorOFallo,
  error,
  marcaDeMail,
  sinError,
  urlCrearContrasena,
  validar,
  type BaseDeInvitaciones,
  type Supabase,
} from "@/lib/invitaciones/nucleo";
import { nombreCompleto, type SedeChica } from "./socios";

/**
 * Servicio de la sección Equipo (C-36, design D7). La base decide el alcance: el jefe gestiona
 * entrenadores y admins de sede; el admin de sede, solo entrenadores de sus sedes. La cuenta nueva
 * la crea el servidor con la service role (regla dura 2) y solo si la base respondió CUENTA_INEXISTENTE.
 */

export type RolDelEquipo = "jefe_admin" | "admin_sede" | "entrenador" | "nutricionista";
export type RolSumable = "admin_sede" | "entrenador" | "nutricionista";

export interface PersonaDelEquipo {
  membresiaId: string;
  usuarioId: string;
  nombre: string;
  email: string;
  rol: RolDelEquipo;
  sedes: SedeChica[];
  conContrasena: boolean;
}

const sedesJson = z.array(z.object({ id: z.string(), nombre: z.string() })).catch([]);
const ROLES = new Set<string>(["jefe_admin", "admin_sede", "entrenador", "nutricionista"]);
const esRolDelEquipo = (r: string): r is RolDelEquipo => ROLES.has(r);

export async function listarEquipo(supabase: Supabase, gimnasioId: string): Promise<PersonaDelEquipo[]> {
  const filas = sinError(await supabase.rpc("equipo_de_mi_alcance", { p_gimnasio: gimnasioId }));
  return filas
    .filter((f) => esRolDelEquipo(f.rol))
    .map((f) => ({
      membresiaId: f.membresia_id,
      usuarioId: f.usuario_id,
      nombre: nombreCompleto(f.nombre, f.apellido, f.email),
      email: f.email,
      rol: f.rol as RolDelEquipo,
      sedes: sedesJson.parse(f.sedes),
      conContrasena: f.con_contrasena,
    }));
}

/** Agrupa por rol en el orden de la pantalla: jefes, admins de sede, entrenadores, nutricionistas. */
export function agruparEquipo(personas: PersonaDelEquipo[]): { rol: RolDelEquipo; personas: PersonaDelEquipo[] }[] {
  const orden: RolDelEquipo[] = ["jefe_admin", "admin_sede", "entrenador", "nutricionista"];
  return orden
    .map((rol) => ({
      rol,
      personas: personas.filter((p) => p.rol === rol).sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    }))
    .filter((g) => g.personas.length > 0);
}

const sumar = z.object({
  nombre: z.string().trim().min(1).max(120),
  email: z.email().trim().toLowerCase().max(254),
  rol: z.enum(["entrenador", "admin_sede", "nutricionista"]),
  sedeId: z.uuid(),
});

export interface BaseDelEquipo extends BaseDeInvitaciones {
  /** Crea la cuenta de Auth sin contraseña (service role, solo servidor). */
  crearUsuario(datos: { email: string; nombre: string; apellido: string }): Promise<string>;
}

export interface Sumado {
  usuarioId: string;
  cuentaNueva: boolean;
  mailEnviado: boolean;
}

/** Separa "Laura Prueba Gómez" en nombre "Laura" y apellido "Prueba Gómez" para la cuenta nueva. */
export function partirNombre(completo: string): { nombre: string; apellido: string } {
  const [nombre = "", ...resto] = completo.trim().split(/\s+/);
  return { nombre, apellido: resto.join(" ") };
}

export async function sumarAlEquipo(
  base: BaseDelEquipo,
  gimnasioId: string,
  datos: { nombre: string; email: string; rol: string; sedeId: string },
): Promise<Sumado> {
  const d = validar(sumar, datos, { nombre: "NOMBRE_INVALIDO", email: "EMAIL_INVALIDO", rol: "ROL_INVALIDO", sedeId: "SEDE_INVALIDA" });
  const llamar = async () =>
    sinError(await base.supabase.rpc("sumar_al_equipo", { p_gimnasio: gimnasioId, p_email: d.email, p_rol: d.rol, p_sede: d.sedeId }));

  let cuentaNueva = false;
  let usuarioId: string;
  try {
    usuarioId = await llamar();
  } catch (e) {
    if (codigoDe(e) !== "CUENTA_INEXISTENTE") throw e;
    // Antes de crear la cuenta, la base ya validó alcance, rol y sede (CUENTA_INEXISTENTE va al final).
    await base.crearUsuario({ email: d.email, ...partirNombre(d.nombre) });
    cuentaNueva = true;
    usuarioId = await llamar();
  }

  const mailEnviado = await avisar(base, gimnasioId, { nombre: d.nombre, email: d.email, rol: d.rol, sedeId: d.sedeId, cuentaNueva });
  return { usuarioId, cuentaNueva, mailEnviado };
}

async function avisar(
  base: BaseDeInvitaciones,
  gimnasioId: string,
  d: { nombre: string; email: string; rol: RolSumable; sedeId: string; cuentaNueva: boolean },
): Promise<boolean> {
  const enviador = enviadorOFallo(base);
  const [marca, sede] = await Promise.all([
    marcaDeMail(base.supabase, gimnasioId),
    base.supabase.from("sede").select("nombre").eq("id", d.sedeId).maybeSingle(),
  ]);
  if (sede.error) throw sede.error;
  const url = d.cuentaNueva ? urlCrearContrasena(base.sitioUrl, d.email) : `${base.sitioUrl}/login`;
  const mail = mailSumadoAlEquipo({ marca, nombre: partirNombre(d.nombre).nombre, rol: d.rol, sede: sede.data?.nombre ?? "", url, cuentaNueva: d.cuentaNueva });
  const [envio] = await enviador.enviar([{ para: d.email, ...mail }]);
  if (!envio?.ok) throw error("MAIL_RECHAZADO", envio && !envio.ok ? envio.error : undefined);
  return true;
}

/** Reenvía el aviso a quien todavía no creó su contraseña (o a quien lo pida). */
export async function reenviarAviso(
  base: BaseDeInvitaciones,
  gimnasioId: string,
  persona: Pick<PersonaDelEquipo, "nombre" | "email" | "rol" | "sedes" | "conContrasena">,
): Promise<void> {
  const sede = persona.sedes[0];
  if (!sede || persona.rol === "jefe_admin") throw error("SIN_PERMISO");
  await avisar(base, gimnasioId, { nombre: persona.nombre, email: persona.email, rol: persona.rol, sedeId: sede.id, cuentaNueva: !persona.conContrasena });
}

/** Busca a una persona del equipo visible para quien actúa (sirve de guarda para reenviar). */
export async function personaDelEquipo(supabase: Supabase, gimnasioId: string, usuarioId: string): Promise<PersonaDelEquipo | null> {
  const equipo = await listarEquipo(supabase, gimnasioId);
  return equipo.find((p) => p.usuarioId === usuarioId && p.rol !== "jefe_admin") ?? null;
}

const UUID = z.uuid();

const ALTA_EN_SEDE = { admin_sede: "alta_admin_sede", entrenador: "alta_entrenador_en_sede", nutricionista: "alta_nutricionista_en_sede" } as const;
const BAJA_DE_SEDE = { admin_sede: "baja_admin_sede", entrenador: "quitar_entrenador_de_sede", nutricionista: "quitar_nutricionista_de_sede" } as const;

/** Suma a otra sede con las RPC de C-03 (ellas validan quién puede). */
export async function sumarASede(supabase: Supabase, rol: RolSumable, usuarioId: string, sedeId: string): Promise<void> {
  const args = { p_usuario: UUID.parse(usuarioId), p_sede: UUID.parse(sedeId) };
  sinError(await supabase.rpc(ALTA_EN_SEDE[rol], args));
}

/** Quita de una sede; al quitar la última, la membresía pasa a baja (C-03). */
export async function quitarDeSede(supabase: Supabase, rol: RolSumable, usuarioId: string, sedeId: string): Promise<void> {
  const args = { p_usuario: UUID.parse(usuarioId), p_sede: UUID.parse(sedeId) };
  sinError(await supabase.rpc(BAJA_DE_SEDE[rol], args));
}
