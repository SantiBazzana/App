import { avisoDelPanelDesdeServidor, avisoSchema, CUERPO_AVISO_MAX, TITULO_AVISO_MAX, type AvisoDelPanel } from "@app/shared";
import { z } from "zod";
import { error, type Supabase } from "@/lib/invitaciones/nucleo";

/**
 * Sección Avisos del panel (C-43, design D4 y D7). Todo pasa por las RPC de
 * `20261231120000_notificaciones.sql`, que validan el rol, el alcance, el límite diario y quiénes
 * reciben el aviso; el panel solo ve cuántos, nunca quiénes.
 */

const UUID = z.uuid();
export const AVISOS_POR_DIA = 5;
export const POR_PAGINA = 50;

/** Error de PostgREST → `ErrorDeAccion`. */
function traducir(e: { code?: string; message?: string } | null): never {
  if (e?.code === "42501") throw error("SIN_PERMISO");
  if (e?.message && /^[A-Z][A-Z_]+$/.test(e.message)) throw error(e.message);
  throw e ?? error("DESCONOCIDO");
}

export async function avisosDelPanel(supabase: Supabase, gimnasioId: string): Promise<AvisoDelPanel[]> {
  const r = await supabase.rpc("avisos_del_panel", { p_gimnasio: UUID.parse(gimnasioId), p_limite: POR_PAGINA, p_desde: 0 });
  if (r.error) traducir(r.error);
  return avisoDelPanelDesdeServidor(r.data);
}

export async function restantesHoy(supabase: Supabase, gimnasioId: string): Promise<number> {
  const r = await supabase.rpc("avisos_restantes_hoy", { p_gimnasio: UUID.parse(gimnasioId) });
  if (r.error) traducir(r.error);
  return z.coerce.number().int().min(0).parse(r.data);
}

/** Cuántos socios lo recibirían ahora. La lista de quiénes no existe en el panel. */
export async function alcanceDeAviso(supabase: Supabase, gimnasioId: string, sedeId: string | null, soloEnRiesgo: boolean): Promise<number> {
  const r = await supabase.rpc("alcance_de_aviso", {
    p_gimnasio: UUID.parse(gimnasioId),
    ...(sedeId === null ? {} : { p_sede: UUID.parse(sedeId) }),
    p_solo_en_riesgo: soloEnRiesgo,
  });
  if (r.error) traducir(r.error);
  return z.coerce.number().int().min(0).parse(r.data);
}

export interface EntradaDeAviso {
  sedeId: string | null;
  soloEnRiesgo: boolean;
  titulo: string;
  cuerpo: string;
}

export type ResultadoDeAviso =
  | { ok: true; id: string; destinatarios: number }
  | { ok: false; error: "VACIO" | "TITULO_LARGO" | "TEXTO_LARGO" };

const respuestaSchema = z.object({ id: z.uuid(), destinatarios: z.number().int().min(0) });

export async function enviarAviso(supabase: Supabase, gimnasioId: string, entrada: EntradaDeAviso): Promise<ResultadoDeAviso> {
  const texto = avisoSchema.safeParse({ titulo: entrada.titulo, cuerpo: entrada.cuerpo });
  if (!texto.success) {
    const largo = (campo: string, max: number) => entrada[campo as "titulo" | "cuerpo"].trim().length > max;
    if (largo("titulo", TITULO_AVISO_MAX)) return { ok: false, error: "TITULO_LARGO" };
    if (largo("cuerpo", CUERPO_AVISO_MAX)) return { ok: false, error: "TEXTO_LARGO" };
    return { ok: false, error: "VACIO" };
  }
  const r = await supabase.rpc("crear_aviso", {
    p_gimnasio: UUID.parse(gimnasioId),
    ...(entrada.sedeId === null ? {} : { p_sede: UUID.parse(entrada.sedeId) }),
    p_solo_en_riesgo: entrada.soloEnRiesgo,
    p_titulo: texto.data.titulo,
    p_cuerpo: texto.data.cuerpo,
  });
  if (r.error) traducir(r.error);
  const v = respuestaSchema.parse(r.data);
  return { ok: true, id: v.id, destinatarios: v.destinatarios };
}
