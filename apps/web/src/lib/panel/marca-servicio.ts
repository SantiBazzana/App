import { error, intentar, sinError, urlDeLogo, type Respuesta, type Supabase } from "@/lib/invitaciones/nucleo";
import { colorDeAcento, limpiarLogo, resolverLogo, type LogoNuevo } from "@/lib/marca/logo";

/**
 * Sección Marca del panel (C-37, design D4–D6). Solo el Jefe de Administradores: lo exige la página
 * (`exigirSeccion`), la acción (`permisoDeSeccion`) y, como última palabra, `panel_actualizar_marca` y
 * las políticas del bucket `marcas`. El nombre de la cadena y el de la app son de solo lectura (D2).
 */

export interface MarcaDelPanel {
  gimnasioId: string;
  nombre: string;
  nombreApp: string | null;
  colorAcento: string | null;
  logoUrl: string | null;
  logoNombre: string | null;
}

export async function cargarMarca(supabase: Supabase, gimnasioId: string): Promise<MarcaDelPanel> {
  const r = await supabase.from("gimnasio").select("id, nombre, nombre_app, color_acento, logo_path").eq("id", gimnasioId).single();
  if (r.error) throw r.error;
  const g = r.data;
  return {
    gimnasioId: g.id,
    nombre: g.nombre,
    nombreApp: g.nombre_app,
    colorAcento: g.color_acento,
    logoUrl: urlDeLogo(supabase, g.logo_path),
    logoNombre: g.logo_path ? (g.logo_path.split("/").pop() ?? null) : null,
  };
}

/** Guarda color y logo. Sube el logo nuevo antes, y borra el anterior solo si se guardó. */
export function guardarMarca(supabase: Supabase, gimnasioId: string, color: string, logo: LogoNuevo): Promise<Respuesta<void>> {
  return intentar(async () => {
    const acento = colorDeAcento(color);
    const actual = await supabase.from("gimnasio").select("logo_path").eq("id", gimnasioId).maybeSingle();
    if (actual.error || !actual.data) throw error("SIN_PERMISO");
    const anterior = actual.data.logo_path;
    const { ruta, subida } = await resolverLogo(supabase, gimnasioId, logo, anterior);
    const r = await supabase.rpc("panel_actualizar_marca", {
      p_gimnasio: gimnasioId,
      p_color_acento: acento,
      p_logo_path: ruta ?? "",
    });
    if (r.error) await limpiarLogo(supabase, subida);
    sinError(r);
    if (anterior && anterior !== ruta) await limpiarLogo(supabase, anterior);
  });
}
