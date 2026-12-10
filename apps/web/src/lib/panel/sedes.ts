import { z } from "zod";
import { error, sinError, validar, type Supabase } from "@/lib/invitaciones/nucleo";

/**
 * Servicio de la sección Sedes (C-36, design D8). Crear y cerrar: jefe (`crear_sede`, `cerrar_sede`).
 * Editar: jefe o admin de esa sede, por la política `sede_update` (solo nombre, dirección y zona).
 */

export interface SedeDelPanel {
  id: string;
  nombre: string;
  direccion: string | null;
  zonaHoraria: string;
  estado: "activa" | "cerrada";
  sociosActivos: number;
  equipo: number;
  editable: boolean;
}

export async function listarSedes(supabase: Supabase, gimnasioId: string): Promise<SedeDelPanel[]> {
  const filas = sinError(await supabase.rpc("sedes_de_mi_alcance", { p_gimnasio: gimnasioId }));
  return filas.map((s) => ({
    id: s.id,
    nombre: s.nombre,
    direccion: s.direccion || null,
    zonaHoraria: s.zona_horaria ?? "",
    estado: s.estado === "cerrada" ? "cerrada" : "activa",
    sociosActivos: s.socios_activos,
    equipo: s.equipo,
    editable: s.editable,
  }));
}

/** Zonas que ofrece el formulario; la base acepta cualquier zona IANA válida. */
export const ZONAS_HORARIAS = [
  "America/Argentina/Buenos_Aires",
  "America/Argentina/Cordoba",
  "America/Argentina/Mendoza",
  "America/Montevideo",
  "America/Santiago",
  "America/Asuncion",
  "America/Sao_Paulo",
  "America/Lima",
  "America/Bogota",
  "America/Mexico_City",
  "Europe/Madrid",
] as const;

const esZonaValida = (z: string) => {
  try {
    new Intl.DateTimeFormat("es", { timeZone: z });
    return true;
  } catch {
    return false;
  }
};

const datosDeSede = z.object({
  nombre: z.string().trim().min(1).max(80),
  direccion: z.string().trim().max(200),
  zonaHoraria: z.string().refine(esZonaValida),
});

const codigos = { nombre: "NOMBRE_INVALIDO", direccion: "DIRECCION_INVALIDA", zonaHoraria: "ZONA_INVALIDA" };

export async function crearSede(
  supabase: Supabase,
  gimnasioId: string,
  datos: { nombre: string; direccion: string; zonaHoraria: string },
): Promise<string> {
  const d = validar(datosDeSede, datos, codigos);
  return sinError(
    await supabase.rpc("crear_sede", { p_gimnasio: gimnasioId, p_nombre: d.nombre, p_direccion: d.direccion, p_zona_horaria: d.zonaHoraria }),
  );
}

export async function editarSede(
  supabase: Supabase,
  gimnasioId: string,
  sedeId: string,
  datos: { nombre: string; direccion: string; zonaHoraria: string },
): Promise<void> {
  const d = validar(datosDeSede, datos, codigos);
  const r = await supabase
    .from("sede")
    .update({ nombre: d.nombre, direccion: d.direccion || null, zona_horaria: d.zonaHoraria })
    .eq("id", sedeId)
    .eq("gimnasio_id", gimnasioId)
    .select("id");
  if (r.error) throw r.error;
  // Sin filas: la RLS no la dejó tocar (otra sede u otra cadena).
  if (r.data.length === 0) throw error("SIN_PERMISO");
}

export async function cerrarSede(supabase: Supabase, sedeId: string): Promise<void> {
  sinError(await supabase.rpc("cerrar_sede", { p_sede: sedeId }));
}
