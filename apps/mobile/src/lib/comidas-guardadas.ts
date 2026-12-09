import type { FechaISO, MomentoComida, ValoresPor100g } from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import { escribir, escribirConDato, leerPorciones, type Porcion, type Resultado } from "@/lib/diario";
import { supabase } from "@/lib/supabase";

/**
 * Favoritos, comidas guardadas y copias del diario (C-53, design D1 a D3). Leer y escribir pasa
 * por RPC security invoker o por las tablas con la RLS de C-20; todo necesita conexión (PA-06).
 */

// ---------------------------------------------------------------- favoritos (D1)

export type Favorito =
  | ({ tipo: "alimento"; id: string; nombre: string; porciones: Porcion[] } & ValoresPor100g)
  | { tipo: "receta"; id: string; nombre: string; gramosPorcion: number; kcal: number };

/** Lo que se marca: un alimento (global o propio) o una receta propia. */
export type RefFavorito = { alimentoId: string } | { recetaId: string };

export async function traerFavoritos(gimnasioId: string): Promise<Favorito[]> {
  const { data, error } = await supabase.rpc("favoritos_nutricion", { p_gimnasio: gimnasioId });
  if (error) throw new Error(error.message);
  return (data ?? []).map((f): Favorito =>
    f.tipo === "receta"
      ? { tipo: "receta", id: f.id, nombre: f.nombre, gramosPorcion: f.gramos_porcion ?? 0, kcal: f.kcal_porcion ?? 0 }
      : {
          tipo: "alimento",
          id: f.id,
          nombre: f.nombre,
          kcal100g: f.kcal_100g ?? 0,
          proteinas100g: f.proteinas_100g ?? 0,
          carbohidratos100g: f.carbohidratos_100g ?? 0,
          grasas100g: f.grasas_100g ?? 0,
          porciones: leerPorciones(f.porciones),
        },
  );
}

const columna = (ref: RefFavorito) => ("alimentoId" in ref ? (["alimento_id", ref.alimentoId] as const) : (["receta_id", ref.recetaId] as const));

export async function esFavorito(gimnasioId: string, ref: RefFavorito): Promise<boolean> {
  const [col, id] = columna(ref);
  const { data, error } = await supabase.from("favorito_nutricion").select("id").eq("gimnasio_id", gimnasioId).eq(col, id).limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** Marcar dos veces no es un error: el índice único de la base lo rechaza y queda marcado igual. */
export function marcarFavorito(gimnasioId: string, ref: RefFavorito): Promise<Resultado> {
  const fila: { gimnasio_id: string; alimento_id: string | null; receta_id: string | null } =
    "alimentoId" in ref
      ? { gimnasio_id: gimnasioId, alimento_id: ref.alimentoId, receta_id: null }
      : { gimnasio_id: gimnasioId, alimento_id: null, receta_id: ref.recetaId };
  return escribir(async () => {
    const r = await supabase.from("favorito_nutricion").insert(fila);
    return r.error?.code === "23505" ? { error: null } : r;
  });
}

export function desmarcarFavorito(gimnasioId: string, ref: RefFavorito): Promise<Resultado> {
  const [col, id] = columna(ref);
  return escribir(() => supabase.from("favorito_nutricion").delete().eq("gimnasio_id", gimnasioId).eq(col, id));
}

// ---------------------------------------------------------------- comidas guardadas (D2)

export interface ComidaGuardada {
  id: string;
  nombre: string;
  items: number;
  kcal: number;
  nombres: string[];
}

export const NOMBRE_COMIDA_MAXIMO = 80;

export async function traerComidasGuardadas(gimnasioId: string): Promise<ComidaGuardada[]> {
  const { data, error } = await supabase.rpc("comidas_guardadas", { p_gimnasio: gimnasioId });
  if (error) throw new Error(error.message);
  return (data ?? []).map((c) => ({ id: c.id, nombre: c.nombre, items: c.items, kcal: c.kcal, nombres: c.nombres ?? [] }));
}

export function guardarComida(gimnasioId: string, fecha: FechaISO, momento: MomentoComida, nombre: string): Promise<Resultado> {
  return escribir(() =>
    supabase.rpc("guardar_comida", { p_gimnasio: gimnasioId, p_fecha: fecha, p_momento: momento, p_nombre: nombre.trim() }),
  );
}

export function renombrarComidaGuardada(id: string, nombre: string): Promise<Resultado> {
  return escribir(() => supabase.from("comida_guardada").update({ nombre: nombre.trim() }).eq("id", id));
}

export function borrarComidaGuardada(id: string): Promise<Resultado> {
  return escribir(() => supabase.from("comida_guardada").delete().eq("id", id));
}

// ---------------------------------------------------------------- cargar y copiar (D2, D3)

/** Lo que devuelven cargar y copiar: cuántos ítems se agregaron y cuáles no (ya no disponibles). */
export interface ResultadoCopia {
  agregados: number;
  omitidos: string[];
}

const resultadoCopiaSchema = z.object({ agregados: z.number().int().min(0), omitidos: z.array(z.string()) });

async function copiar(accion: () => PromiseLike<{ data?: unknown; error: { code?: string; message: string } | null }>): Promise<Resultado<ResultadoCopia>> {
  const r = await escribirConDato<unknown>(accion);
  if (!r.ok) return r;
  const leido = resultadoCopiaSchema.safeParse(r.dato);
  return leido.success ? { ok: true, dato: leido.data } : { ok: false, codigo: "RESPUESTA_INVALIDA", mensaje: t("erroresDiario.generico") };
}

export function cargarComidaGuardada(gimnasioId: string, comidaId: string, fecha: FechaISO, momento: MomentoComida) {
  return copiar(() =>
    supabase.rpc("cargar_comida_guardada", { p_gimnasio: gimnasioId, p_comida: comidaId, p_fecha: fecha, p_momento: momento }),
  );
}

export interface DestinoComida {
  fecha: FechaISO;
  momento: MomentoComida;
}

export function copiarComida(gimnasioId: string, desde: DestinoComida, hasta: DestinoComida) {
  return copiar(() =>
    supabase.rpc("copiar_comida", {
      p_gimnasio: gimnasioId,
      p_desde_fecha: desde.fecha,
      p_desde_momento: desde.momento,
      p_hasta_fecha: hasta.fecha,
      p_hasta_momento: hasta.momento,
    }),
  );
}

export function copiarDia(gimnasioId: string, desde: FechaISO, hasta: FechaISO) {
  return copiar(() => supabase.rpc("copiar_dia", { p_gimnasio: gimnasioId, p_desde: desde, p_hasta: hasta }));
}

/** "Granola casera" · "Granola y Yogur" · "Granola, Yogur y Pan". */
export function listaDeNombres(nombres: readonly string[]): string {
  const comillas = nombres.map((n) => `"${n}"`);
  if (comillas.length <= 1) return comillas.join("");
  return `${comillas.slice(0, -1).join(", ")} y ${comillas.at(-1)}`;
}

export const textoItems = (n: number) => (n === 1 ? t("comidasGuardadas.unItem") : t("comidasGuardadas.nItems", { n }));
