import {
  metricasSchema,
  socioEnRiesgoSchema,
  umbralSchema,
  type MetricasDelGimnasio,
  type SocioEnRiesgo,
} from "@app/shared";
import { z } from "zod";
import { error, type Supabase } from "@/lib/invitaciones/nucleo";
import type { FiltrosDeMetricas } from "./metricas-formato";

/**
 * Sección Métricas del panel (C-42). Todo sale de las RPC de
 * `20261230120000_metricas_socios_en_riesgo.sql`, que validan el alcance y solo leen membresías y
 * fechas de entrenamiento.
 */

const UUID = z.guid();
/** La RPC no devuelve más de esto por llamada. */
const POR_PEDIDO = 200;

/** Error de PostgREST → `ErrorDeAccion`. */
function traducir(e: { code?: string; message?: string }): never {
  if (e.code === "42501") throw error("SIN_PERMISO");
  if (e.message && /^[A-Z][A-Z_]+$/.test(e.message)) throw error(e.message);
  throw e;
}

export async function metricasDelPanel(supabase: Supabase, gimnasioId: string, sedeId: string | null): Promise<MetricasDelGimnasio> {
  const r = await supabase.rpc("metricas_del_gimnasio", {
    p_gimnasio: UUID.parse(gimnasioId),
    ...(sedeId ? { p_sede: UUID.parse(sedeId) } : {}),
  });
  if (r.error) traducir(r.error);
  return metricasSchema.parse(r.data);
}

export interface ListaEnRiesgo {
  filas: SocioEnRiesgo[];
  total: number;
}

export async function sociosEnRiesgo(supabase: Supabase, gimnasioId: string, f: FiltrosDeMetricas): Promise<ListaEnRiesgo> {
  const filas: SocioEnRiesgo[] = [];
  while (filas.length < f.hasta) {
    const pedido = Math.min(f.hasta - filas.length, POR_PEDIDO);
    const r = await supabase.rpc("socios_en_riesgo_panel", {
      p_gimnasio: UUID.parse(gimnasioId),
      p_limite: pedido,
      p_desde: filas.length,
      ...(f.sedeId ? { p_sede: UUID.parse(f.sedeId) } : {}),
      ...(f.tramo ? { p_tramo: f.tramo } : {}),
    });
    if (r.error) traducir(r.error);
    const tanda = z.array(socioEnRiesgoSchema).parse(r.data);
    filas.push(...tanda);
    if (tanda.length < pedido) break;
  }
  return { filas, total: filas[0]?.total ?? 0 };
}

export async function umbralDe(supabase: Supabase, gimnasioId: string): Promise<number> {
  const r = await supabase.from("gimnasio").select("dias_riesgo").eq("id", UUID.parse(gimnasioId)).single();
  if (r.error) traducir(r.error);
  return r.data.dias_riesgo;
}

export async function guardarUmbral(
  supabase: Supabase,
  gimnasioId: string,
  entrada: string,
): Promise<{ ok: true; dias: number } | { ok: false }> {
  const dias = umbralSchema.safeParse(entrada);
  if (!dias.success) return { ok: false };
  const r = await supabase.rpc("panel_guardar_umbral_riesgo", { p_gimnasio: UUID.parse(gimnasioId), p_dias: dias.data });
  if (r.error) traducir(r.error);
  return { ok: true, dias: dias.data };
}
