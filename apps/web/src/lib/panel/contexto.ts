import type { Database } from "@app/shared";
import type { Tema } from "@app/ui-tokens";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CadenaDelStaff } from "./entrada";
import { ROLES_DE_STAFF, esRolDeStaff, type RolDeStaff } from "./secciones";

type Supabase = SupabaseClient<Database>;

export interface CadenaDelPanel {
  id: string;
  slug: string;
  /** `nombre_app` o, si falta, `nombre` (design D6). */
  nombre: string;
  colorAcento: string | null;
  logoUrl: string | null;
}

export interface PersonaDelPanel {
  id: string;
  email: string;
  nombre: string | null;
  esSuperadmin: boolean;
  tema: Tema;
}

export interface Sede {
  id: string;
  nombre: string;
}

export type ContextoDelPanel =
  | {
      acceso: "ok";
      cadena: CadenaDelPanel;
      roles: RolDeStaff[];
      /** Sedes activas donde trabaja; "todas" para el Jefe de Administradores. */
      sedes: Sede[] | "todas";
      persona: PersonaDelPanel;
      /** Todas las cadenas donde es staff (selector de cadena, D5). */
      cadenas: CadenaDelStaff[];
    }
  | { acceso: "suspendida"; cadena: CadenaDelPanel; persona: PersonaDelPanel }
  | { acceso: "prohibido" };

const PROHIBIDO = { acceso: "prohibido" } as const;

function ordenarRoles(roles: RolDeStaff[]): RolDeStaff[] {
  return ROLES_DE_STAFF.filter((r) => roles.includes(r));
}

/** Cadenas donde la persona tiene una membresía activa de staff, por nombre (design D2). */
export async function cadenasDelStaff(supabase: Supabase, usuarioId: string): Promise<CadenaDelStaff[]> {
  const { data, error } = await supabase
    .from("membresia")
    .select("rol, gimnasio!inner(id, slug, nombre, nombre_app, color_acento)")
    .eq("usuario_id", usuarioId)
    .eq("estado", "activa")
    .in("rol", [...ROLES_DE_STAFF]);
  if (error) throw error;

  const porCadena = new Map<string, CadenaDelStaff>();
  for (const fila of data) {
    if (!esRolDeStaff(fila.rol)) continue;
    const g = fila.gimnasio;
    const actual = porCadena.get(g.id) ?? { id: g.id, slug: g.slug, nombre: g.nombre_app ?? g.nombre, roles: [], colorAcento: g.color_acento };
    actual.roles = ordenarRoles([...actual.roles, fila.rol]);
    porCadena.set(g.id, actual);
  }
  return [...porCadena.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR"));
}

/**
 * Lo que mira el proxy (design D3, capa 1): una sola lectura con el cliente del usuario.
 * RLS ya oculta las cadenas ajenas, así que una ajena y una inexistente dan lo mismo.
 */
export async function tieneAccesoAlPanel(supabase: Supabase, usuarioId: string, slug: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("membresia")
    .select("id, gimnasio!inner(slug)")
    .eq("usuario_id", usuarioId)
    .eq("estado", "activa")
    .in("rol", [...ROLES_DE_STAFF])
    .eq("gimnasio.slug", slug)
    .limit(1);
  if (error) throw error;
  return data.length > 0;
}

function urlDeLogo(supabase: Supabase, ruta: string | null): string | null {
  return ruta ? supabase.storage.from("marcas").getPublicUrl(ruta).data.publicUrl : null;
}

/** Todo lo que necesita el marco del panel de una cadena (design D3, capa 2). */
export async function cargarContextoDelPanel(supabase: Supabase, slug: string): Promise<ContextoDelPanel> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return PROHIBIDO;

  const cadenas = await cadenasDelStaff(supabase, user.id);
  const elegida = cadenas.find((c) => c.slug === slug);
  if (!elegida) return PROHIBIDO;

  const [gimnasio, perfil, datos] = await Promise.all([
    supabase.from("gimnasio").select("id, slug, nombre, nombre_app, color_acento, logo_path, estado").eq("id", elegida.id).single(),
    supabase.from("perfil").select("es_superadmin").eq("id", user.id).maybeSingle(),
    supabase.from("perfil_cadena").select("nombre, tema").eq("usuario_id", user.id).eq("gimnasio_id", elegida.id).maybeSingle(),
  ]);
  if (gimnasio.error) throw gimnasio.error;
  const g = gimnasio.data;

  const cadena: CadenaDelPanel = {
    id: g.id,
    slug: g.slug,
    nombre: g.nombre_app ?? g.nombre,
    colorAcento: g.color_acento,
    logoUrl: urlDeLogo(supabase, g.logo_path),
  };
  const persona: PersonaDelPanel = {
    id: user.id,
    email: user.email ?? "",
    nombre: datos.data?.nombre ?? null,
    esSuperadmin: perfil.data?.es_superadmin ?? false,
    tema: datos.data?.tema ?? "oscuro",
  };
  if (g.estado !== "activo") return { acceso: "suspendida", cadena, persona };

  return { acceso: "ok", cadena, roles: elegida.roles, sedes: await sedesDelStaff(supabase, user.id, elegida), persona, cadenas };
}

async function sedesDelStaff(supabase: Supabase, usuarioId: string, cadena: CadenaDelStaff): Promise<Sede[] | "todas"> {
  if (cadena.roles.includes("jefe_admin")) return "todas";
  const { data, error } = await supabase
    .from("membresia_sede")
    .select("sede!inner(id, nombre, estado), membresia!inner(usuario_id, gimnasio_id, rol, estado)")
    .is("baja_en", null)
    .eq("membresia.usuario_id", usuarioId)
    .eq("membresia.gimnasio_id", cadena.id)
    .eq("membresia.estado", "activa")
    .in("membresia.rol", ["admin_sede", "entrenador", "nutricionista"])
    .eq("sede.estado", "activa");
  if (error) throw error;
  const sedes = new Map(data.map((f) => [f.sede.id, { id: f.sede.id, nombre: f.sede.nombre }]));
  return [...sedes.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR"));
}
