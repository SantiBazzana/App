import {
  desafiosDelPanelDesdeServidor,
  rankingPanelDesdeServidor,
  validarDesafio,
  type DesafioEntrada,
  type DesafiosDelPanel,
  type ErroresDesafio,
  type FilaRankingPanel,
} from "@app/shared";
import { z } from "zod";
import { error, type Supabase } from "@/lib/invitaciones/nucleo";

/**
 * Sección Desafíos del panel (C-41, design D6 a D8). Todo pasa por las RPC de
 * `20261229120000_desafios_logros.sql`, que validan permisos y reglas y nunca devuelven quién está
 * detrás de un alias.
 */

const UUID = z.uuid();
export const POR_PAGINA = 50;

/** Error de PostgREST → `ErrorDeAccion`. */
function traducir(e: { code?: string; message?: string } | null): never {
  if (e?.code === "42501") throw error("SIN_PERMISO");
  if (e?.message && /^[A-Z][A-Z_]+$/.test(e.message)) throw error(e.message);
  throw e ?? error("DESCONOCIDO");
}

export async function listarDesafios(supabase: Supabase, gimnasioId: string): Promise<DesafiosDelPanel> {
  const r = await supabase.rpc("desafios_del_panel", { p_gimnasio: UUID.parse(gimnasioId) });
  if (r.error) traducir(r.error);
  return desafiosDelPanelDesdeServidor(r.data);
}

export interface EjercicioParaDesafio {
  id: string;
  nombre: string;
}

/** Ejercicios de peso y repeticiones, generales o de la cadena: los únicos que admite un desafío. */
export async function ejerciciosParaDesafio(supabase: Supabase, gimnasioId: string): Promise<EjercicioParaDesafio[]> {
  const r = await supabase
    .from("ejercicio")
    .select("id, nombre")
    .eq("tipo", "peso_reps")
    .in("ambito", ["global", "gimnasio"])
    .or(`gimnasio_id.is.null,gimnasio_id.eq.${UUID.parse(gimnasioId)}`)
    .is("borrado_en", null)
    .order("nombre")
    .limit(1000);
  if (r.error) traducir(r.error);
  return r.data;
}

export type ResultadoGuardar = { ok: true; id: string } | { ok: false; errores: ErroresDesafio };

/**
 * Crea (`id` null) o edita. Si el desafío ya empezó o tiene participantes, las reglas se toman de lo
 * guardado y solo cambian título y descripción (la base también lo exige).
 */
export async function guardarDesafio(
  supabase: Supabase,
  gimnasioId: string,
  id: string | null,
  entrada: DesafioEntrada,
): Promise<ResultadoGuardar> {
  const { hoy, desafios } = await listarDesafios(supabase, gimnasioId);
  const actual = id ? desafios.find((d) => d.id === id) : undefined;
  if (id && !actual) throw error("DESAFIO_INEXISTENTE");

  const completa: DesafioEntrada = actual?.bloqueado
    ? {
        titulo: entrada.titulo,
        descripcion: entrada.descripcion,
        tipo: actual.tipo,
        ejercicioId: actual.ejercicioId,
        objetivo: String(actual.objetivo).replace(".", ","),
        inicio: actual.inicio,
        fin: actual.fin,
        rankingVisible: actual.rankingVisible,
      }
    : entrada;
  const revisado = validarDesafio(completa, actual?.bloqueado ? null : hoy);
  if (!revisado.ok) return revisado;

  const r = await supabase.rpc("guardar_desafio", {
    p_gimnasio: UUID.parse(gimnasioId),
    p_desafio: { ...revisado.datos, ...(id ? { id: UUID.parse(id) } : {}) },
  });
  if (r.error) traducir(r.error);
  return { ok: true, id: r.data };
}

export async function borrarDesafio(supabase: Supabase, id: string): Promise<void> {
  const r = await supabase.rpc("borrar_desafio", { p_desafio: UUID.parse(id) });
  if (r.error) traducir(r.error);
}

export interface RankingDelPanel {
  filas: FilaRankingPanel[];
  total: number;
}

/** Los primeros `hasta` puestos y cuántos hay en total. */
export async function rankingDelPanel(supabase: Supabase, id: string, hasta: number): Promise<RankingDelPanel> {
  const r = await supabase.rpc("ranking_desafio_panel", { p_desafio: UUID.parse(id), p_desde: 0, p_limite: hasta });
  if (r.error) traducir(r.error);
  const filas = rankingPanelDesdeServidor(r.data);
  return { filas, total: filas[0]?.total ?? 0 };
}

export async function ocultarAlias(supabase: Supabase, participacionId: string): Promise<void> {
  const r = await supabase.rpc("ocultar_alias", { p_participacion: UUID.parse(participacionId) });
  if (r.error) traducir(r.error);
}
