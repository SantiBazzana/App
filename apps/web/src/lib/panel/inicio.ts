import type { Database } from "@app/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContextoDelPanel } from "./contexto";
import { rolPrincipal } from "./secciones";

type Supabase = SupabaseClient<Database>;
type ContextoOk = Extract<ContextoDelPanel, { acceso: "ok" }>;

/**
 * Números del Inicio (design D7). Solo conteos de personas y sedes, que RLS y las RPC de alcance
 * ya acotan al rol: nunca datos de alimentación (RN-GI-04).
 */
export type ResumenDeInicio =
  | { tipo: "admin"; sedes: number; socios: number; staff: number }
  | { tipo: "entrenador"; sociosQueComparten: number };

const ROLES_DEL_EQUIPO = new Set(["jefe_admin", "admin_sede", "entrenador"]);

export async function resumenDeInicio(supabase: Supabase, ctx: ContextoOk): Promise<ResumenDeInicio> {
  if (rolPrincipal(ctx.roles) === "entrenador") {
    const { data, error } = await supabase.rpc("socios_visibles_entrenador", { p_gimnasio: ctx.cadena.id });
    if (error) throw error;
    return { tipo: "entrenador", sociosQueComparten: data.length };
  }

  const [personas, sedes] = await Promise.all([
    supabase.rpc("personas_de_mi_alcance", { p_gimnasio: ctx.cadena.id }),
    ctx.sedes === "todas"
      ? supabase.from("sede").select("id", { count: "exact", head: true }).eq("gimnasio_id", ctx.cadena.id).eq("estado", "activa")
      : Promise.resolve({ count: ctx.sedes.length, error: null }),
  ]);
  if (personas.error) throw personas.error;
  if (sedes.error) throw sedes.error;
  return {
    tipo: "admin",
    sedes: sedes.count ?? 0,
    socios: personas.data.filter((p) => p.roles.includes("socio")).length,
    staff: personas.data.filter((p) => p.roles.some((r) => ROLES_DEL_EQUIPO.has(r))).length,
  };
}
