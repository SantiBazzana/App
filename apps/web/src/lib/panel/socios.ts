import { sociosVisiblesDesdeServidor } from "@app/shared";
import { z } from "zod";
import {
  enviarInvitaciones,
  error,
  sinError,
  urlDeInvitacion,
  validar,
  type BaseDeInvitaciones,
  type ResultadoEnvios,
  type Supabase,
  type Tabla,
} from "@/lib/invitaciones/nucleo";

/**
 * Servicio de la sección Socios del panel (C-36, design D3, D5 y D6). Toda la autorización la
 * decide la base (RPC security definer y RLS); acá solo se arman los pedidos y se leen los filtros.
 * Nunca toca datos de alimentación (RN-GI-04).
 */

export const VISTAS_DE_SOCIOS = ["socios", "invitaciones", "lotes", "mostrador"] as const;
export type VistaDeSocios = (typeof VISTAS_DE_SOCIOS)[number];
export const ESTADOS_DE_SOCIO = ["activa", "baja", "todos"] as const;
export type FiltroDeEstado = (typeof ESTADOS_DE_SOCIO)[number];
export const POR_PAGINA = 50;

export interface FiltrosDeSocios {
  vista: VistaDeSocios;
  busqueda: string;
  sedeId: string | null;
  estado: FiltroDeEstado;
  pagina: number;
}

type Parametros = Readonly<Record<string, string | string[] | undefined>>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const UUID = z.uuid();

/** Lee los filtros de la URL; lo que no se entiende vuelve al valor por defecto (no rompe la página). */
export function filtrosDeSocios(p: Parametros): FiltrosDeSocios {
  const vista = uno(p.vista);
  const estado = uno(p.estado);
  const sede = uno(p.sede);
  const pagina = Number.parseInt(uno(p.pagina), 10);
  return {
    vista: (VISTAS_DE_SOCIOS as readonly string[]).includes(vista) ? (vista as VistaDeSocios) : "socios",
    busqueda: uno(p.q).trim().slice(0, 100),
    sedeId: UUID.safeParse(sede).success ? sede : null,
    estado: (ESTADOS_DE_SOCIO as readonly string[]).includes(estado) ? (estado as FiltroDeEstado) : "activa",
    pagina: Number.isFinite(pagina) && pagina > 0 ? Math.min(pagina, 10_000) : 1,
  };
}

/** Arma la URL de la sección con los filtros, sin los valores por defecto. */
export function urlDeSocios(slug: string, f: Partial<FiltrosDeSocios>): string {
  const q = new URLSearchParams();
  if (f.vista && f.vista !== "socios") q.set("vista", f.vista);
  if (f.busqueda) q.set("q", f.busqueda);
  if (f.sedeId) q.set("sede", f.sedeId);
  if (f.estado && f.estado !== "activa") q.set("estado", f.estado);
  if (f.pagina && f.pagina > 1) q.set("pagina", String(f.pagina));
  const s = q.toString();
  return `/panel/${slug}/socios${s ? `?${s}` : ""}`;
}

export interface SedeChica {
  id: string;
  nombre: string;
}

export interface SocioDelPanel {
  membresiaId: string;
  usuarioId: string;
  nombre: string;
  email: string;
  estado: "activa" | "baja";
  altaEn: string;
  bajaEn: string | null;
  sedes: SedeChica[];
}

const sedesJson = z.array(z.object({ id: z.string(), nombre: z.string() })).catch([]);

export function nombreCompleto(nombre: string | null, apellido: string | null, respaldo: string): string {
  const n = [nombre, apellido].filter((x): x is string => !!x && x.trim() !== "").join(" ").trim();
  return n || respaldo;
}

export async function listarSocios(
  supabase: Supabase,
  gimnasioId: string,
  f: FiltrosDeSocios,
): Promise<{ filas: SocioDelPanel[]; total: number }> {
  const filas = sinError(
    await supabase.rpc("socios_de_mi_alcance", {
      p_gimnasio: gimnasioId,
      p_busqueda: f.busqueda || undefined,
      p_sede: f.sedeId ?? undefined,
      p_estado: f.estado === "todos" ? undefined : f.estado,
      p_limite: POR_PAGINA,
      p_desde: (f.pagina - 1) * POR_PAGINA,
    }),
  );
  return {
    total: filas[0]?.total ?? 0,
    filas: filas.map((s) => ({
      membresiaId: s.membresia_id,
      usuarioId: s.usuario_id,
      nombre: nombreCompleto(s.nombre, s.apellido, s.email),
      email: s.email,
      estado: s.estado === "baja" ? "baja" : "activa",
      altaEn: s.alta_en,
      bajaEn: s.baja_en,
      sedes: sedesJson.parse(s.sedes),
    })),
  };
}

export interface SocioDelEntrenador {
  usuarioId: string;
  nombre: string;
  /** Ids de sus sedes activas. */
  sedes: string[];
  ultimoEntrenamiento: string | null;
  entrenamientos4Semanas: number;
}

/**
 * Vista del entrenador: solo quien le comparte su progreso, sin email (RN-GI-02). Mantiene el orden
 * de la base (C-40): último entrenamiento visible primero, los que no tienen al final.
 */
export async function sociosDelEntrenador(supabase: Supabase, gimnasioId: string, busqueda: string): Promise<SocioDelEntrenador[]> {
  const filas = sociosVisiblesDesdeServidor(sinError(await supabase.rpc("socios_visibles_entrenador", { p_gimnasio: gimnasioId })));
  const q = busqueda.trim().toLocaleLowerCase("es");
  return filas
    .map((s) => ({
      usuarioId: s.usuarioId,
      nombre: nombreCompleto(s.nombre, s.apellido, "—"),
      sedes: s.sedes,
      ultimoEntrenamiento: s.ultimoEntrenamiento,
      entrenamientos4Semanas: s.entrenamientos4Semanas,
    }))
    .filter((s) => !q || s.nombre.toLocaleLowerCase("es").includes(q));
}

export async function darDeBaja(supabase: Supabase, membresiaId: string): Promise<void> {
  sinError(await supabase.rpc("dar_de_baja_socio", { p_membresia: UUID.parse(membresiaId) }));
}

// -----------------------------------------------------------------------------
// Invitación individual (design D5)
// -----------------------------------------------------------------------------

const DIA_MS = 86_400_000;
export const DIAS_INVITACION_EMAIL = 30;
export const DIAS_INVITACION_ENLACE = 7;

const invitacionPorEmail = z.object({
  nombre: z.string().trim().min(1).max(120),
  email: z.email().trim().toLowerCase().max(254),
  sedeId: z.uuid(),
});

export interface InvitacionMandada extends ResultadoEnvios {
  id: string;
}

/** Por email: un uso, atada al email, 30 días, sale el mail con la marca de la cadena. */
export async function invitarPorEmail(
  base: BaseDeInvitaciones,
  gimnasioId: string,
  datos: { nombre: string; email: string; sedeId: string },
  ahora: Date = new Date(),
): Promise<InvitacionMandada> {
  const d = validar(invitacionPorEmail, datos, { nombre: "NOMBRE_INVALIDO", email: "EMAIL_INVALIDO", sedeId: "SEDE_INVALIDA" });
  const vence = new Date(ahora.getTime() + DIAS_INVITACION_EMAIL * DIA_MS).toISOString();
  const [creada] = sinError(
    await base.supabase.rpc("crear_invitacion", {
      p_gimnasio: gimnasioId,
      p_sede: d.sedeId,
      p_rol: "socio",
      p_email: d.email,
      p_usos_max: 1,
      p_vence_en: vence,
      p_nombre: d.nombre,
    }),
  );
  if (!creada) throw error("DESCONOCIDO");
  const envio = await enviarInvitaciones(base, gimnasioId, [
    { id: creada.id, codigo: creada.codigo, email: d.email, nombre_invitado: d.nombre, vence_en: vence },
  ]);
  return { id: creada.id, ...envio };
}

export interface EnlaceDeInvitacion {
  id: string;
  codigo: string;
  url: string;
  venceEn: string;
}

/** Enlace o QR de un uso: sin email, 7 días (para mandar por WhatsApp o mostrar en pantalla). */
export async function crearEnlace(
  base: Pick<BaseDeInvitaciones, "supabase" | "sitioUrl">,
  gimnasioId: string,
  sedeId: string,
  ahora: Date = new Date(),
): Promise<EnlaceDeInvitacion> {
  if (!UUID.safeParse(sedeId).success) throw error("SEDE_INVALIDA");
  const vence = new Date(ahora.getTime() + DIAS_INVITACION_ENLACE * DIA_MS).toISOString();
  const [creada] = sinError(
    await base.supabase.rpc("crear_invitacion", {
      p_gimnasio: gimnasioId,
      p_sede: sedeId,
      p_rol: "socio",
      p_email: "",
      p_usos_max: 1,
      p_vence_en: vence,
    }),
  );
  if (!creada) throw error("DESCONOCIDO");
  return { id: creada.id, codigo: creada.codigo, url: urlDeInvitacion(base.sitioUrl, creada.codigo), venceEn: vence };
}

export type EstadoDeInvitacion = "pendiente" | "sin_enviar" | "error_envio" | "vencida";

export interface InvitacionPendiente {
  id: string;
  nombre: string | null;
  email: string | null;
  codigo: string;
  sede: string;
  estado: EstadoDeInvitacion;
  /** "email", "enlace" o el nombre del archivo del lote. */
  origen: { tipo: "email" | "enlace" } | { tipo: "lote"; archivo: string };
  ultimoEnvio: string | null;
  venceEn: string;
}

type FilaInvitacion = Pick<
  Tabla<"invitacion">,
  "id" | "nombre_invitado" | "email" | "codigo" | "vence_en" | "enviada_en" | "error_envio" | "lote_id" | "creado_en"
> & { sede: { nombre: string } | null; lote_alta: { nombre_archivo: string } | null };

export function estadoDeInvitacion(i: Pick<FilaInvitacion, "email" | "vence_en" | "enviada_en" | "error_envio">, ahora: Date): EstadoDeInvitacion {
  if (new Date(i.vence_en).getTime() <= ahora.getTime()) return "vencida";
  if (i.email && i.error_envio) return "error_envio";
  if (i.email && !i.enviada_en) return "sin_enviar";
  return "pendiente";
}

/**
 * Invitaciones de socios que nadie usó todavía, del alcance de quien mira (RLS de `invitacion`).
 * No incluye los códigos de mostrador (`usos_max` nulo) ni las revocadas. Las vencidas se muestran
 * 60 días para poder reenviarlas.
 */
export async function invitacionesPendientes(supabase: Supabase, gimnasioId: string, ahora: Date = new Date()): Promise<InvitacionPendiente[]> {
  const desde = new Date(ahora.getTime() - 60 * DIA_MS).toISOString();
  const lectura = await supabase
    .from("invitacion")
    .select("id, nombre_invitado, email, codigo, vence_en, enviada_en, error_envio, lote_id, creado_en, sede(nombre), lote_alta(nombre_archivo)")
    .eq("gimnasio_id", gimnasioId)
    .eq("rol", "socio")
    .eq("usos", 0)
    .not("usos_max", "is", null)
    .is("revocada_en", null)
    .gt("vence_en", desde)
    .order("creado_en", { ascending: false })
    .limit(500);
  if (lectura.error) throw lectura.error;
  const filas: FilaInvitacion[] = lectura.data;
  return filas.map((i) => ({
    id: i.id,
    nombre: i.nombre_invitado,
    email: i.email,
    codigo: i.codigo,
    sede: i.sede?.nombre ?? "",
    estado: estadoDeInvitacion(i, ahora),
    origen: i.lote_id ? { tipo: "lote", archivo: i.lote_alta?.nombre_archivo ?? "" } : { tipo: i.email ? "email" : "enlace" },
    ultimoEnvio: i.enviada_en,
    venceEn: i.vence_en,
  }));
}

export async function revocar(supabase: Supabase, invitacionId: string): Promise<void> {
  sinError(await supabase.rpc("revocar_invitacion", { p_invitacion: UUID.parse(invitacionId) }));
}

// -----------------------------------------------------------------------------
// Código de mostrador (design D6, RN-AU-07): lo abre la persona de turno, vence a los 15 minutos.
// -----------------------------------------------------------------------------

/** Cada cuánto la pestaña abierta renueva el código (vence a los 15 minutos). */
export const RENOVAR_MOSTRADOR_MS = 10 * 60_000;

export interface CodigoDeMostrador {
  id: string;
  codigo: string;
  sedeId: string;
  venceEn: string;
  usos: number;
}

export async function abrirMostrador(supabase: Supabase, sedeId: string): Promise<CodigoDeMostrador> {
  const [abierto] = sinError(await supabase.rpc("abrir_codigo_mostrador", { p_sede: UUID.parse(sedeId) }));
  if (!abierto) throw error("DESCONOCIDO");
  return { id: abierto.id, codigo: abierto.codigo, sedeId, venceEn: abierto.vence_en, usos: 0 };
}

/** Estado actual de un código abierto (para la pestaña): `null` si se cerró o venció. */
export async function estadoDelMostrador(supabase: Supabase, id: string, ahora: Date = new Date()): Promise<CodigoDeMostrador | null> {
  if (!UUID.safeParse(id).success) return null;
  const lectura = await supabase
    .from("invitacion")
    .select("id, codigo, sede_id, vence_en, usos, revocada_en, usos_max")
    .eq("id", id)
    .maybeSingle();
  if (lectura.error) throw lectura.error;
  const i: Pick<Tabla<"invitacion">, "id" | "codigo" | "sede_id" | "vence_en" | "usos" | "revocada_en" | "usos_max"> | null = lectura.data;
  if (!i || i.usos_max !== null || i.revocada_en || !i.sede_id || new Date(i.vence_en).getTime() <= ahora.getTime()) return null;
  return { id: i.id, codigo: i.codigo, sedeId: i.sede_id, venceEn: i.vence_en, usos: i.usos };
}

export async function renovarMostrador(supabase: Supabase, id: string): Promise<string> {
  return sinError(await supabase.rpc("renovar_codigo_mostrador", { p_id: UUID.parse(id) }));
}

export async function cerrarMostrador(supabase: Supabase, id: string): Promise<void> {
  sinError(await supabase.rpc("cerrar_codigo_mostrador", { p_id: UUID.parse(id) }));
}

/** "H4TR82KD" → "H4TR 82KD", para dictarlo. */
export const codigoLegible = (codigo: string) => codigo.replace(/(.{4})(?=.)/g, "$1 ");
