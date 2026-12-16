import {
  MOMENTOS_COMIDA,
  momentoComidaSchema,
  type FechaISO,
  type MomentoComida,
  type OrigenItemComida,
  type ValoresItem,
  type ValoresPor100g,
} from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { supabase } from "@/lib/supabase";
import { hayRed } from "@/offline/red";

/**
 * Diario de comidas en la app (C-23, design D1–D3, D6 y D8). Agregar pasa por la RPC
 * agregar_a_comida; editar y borrar ítems y el agua van directo a las tablas con la RLS de C-20.
 * La nutrición es solo con conexión en F1 (PA-06).
 */

export const VASO_ML = 250;

/** Fecha y momento de las pantallas de agregar y editar; sin params válidos, hoy y desayuno. */
export function paramsDelMomento(p: { fecha?: string | string[]; momento?: string | string[] }): { fecha: FechaISO; momento: MomentoComida } {
  const fecha = typeof p.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.fecha) ? p.fecha : hoyIso();
  const m = momentoComidaSchema.safeParse(p.momento);
  return { fecha, momento: m.success ? m.data : "desayuno" };
}

export interface ItemDiario extends ValoresItem {
  id: string;
  comidaId: string;
  momento: MomentoComida;
  nombre: string;
  alimentoId: string | null;
  recetaId: string | null;
  porcionId: string | null;
  porcionNombre: string | null;
  cantidadPorciones: number | null;
  gramos: number | null;
  origen: OrigenItemComida;
  /** Con origen `dieta`: los gramos que decía la dieta al cargarlo (C-55b). */
  gramosDieta?: number | null;
  creadoEn: string;
}

export interface FilaItem {
  id: string;
  nombre: string;
  kcal: number;
  proteinas_g: number;
  carbohidratos_g: number;
  grasas_g: number;
  alimento_id: string | null;
  receta_id: string | null;
  porcion_id: string | null;
  cantidad_porciones: number | null;
  gramos: number | null;
  origen: OrigenItemComida;
  creado_en: string;
  gramos_dieta?: number | null;
  porcion_alimento: { nombre: string } | null;
}

export interface FilaComida {
  id: string;
  momento: MomentoComida;
  item_registro_comida: FilaItem[];
}

/** Ítems del día ordenados por momento y por hora de carga. */
export function itemsDesdeServidor(comidas: readonly FilaComida[]): ItemDiario[] {
  const items = comidas.flatMap((c) =>
    c.item_registro_comida.map(
      (i): ItemDiario => ({
        id: i.id,
        comidaId: c.id,
        momento: c.momento,
        nombre: i.nombre,
        kcal: i.kcal,
        proteinasG: i.proteinas_g,
        carbohidratosG: i.carbohidratos_g,
        grasasG: i.grasas_g,
        alimentoId: i.alimento_id,
        recetaId: i.receta_id,
        porcionId: i.porcion_id,
        porcionNombre: i.porcion_alimento?.nombre ?? null,
        cantidadPorciones: i.cantidad_porciones,
        gramos: i.gramos,
        origen: i.origen,
        gramosDieta: i.gramos_dieta ?? null,
        creadoEn: i.creado_en,
      }),
    ),
  );
  const orden = (m: MomentoComida) => MOMENTOS_COMIDA.indexOf(m);
  return items.sort((a, b) => orden(a.momento) - orden(b.momento) || a.creadoEn.localeCompare(b.creadoEn));
}

export interface AguaDelDia {
  totalMl: number;
  /** La última toma del día, la que borra "−". */
  ultimaId: string | null;
}

export function aguaDesdeServidor(tomas: readonly { id: string; ml: number; creado_en: string }[]): AguaDelDia {
  let ultima: { id: string; creado_en: string } | null = null;
  let totalMl = 0;
  for (const toma of tomas) {
    totalMl += toma.ml;
    if (ultima === null || toma.creado_en >= ultima.creado_en) ultima = toma;
  }
  return { totalMl, ultimaId: ultima?.id ?? null };
}

const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

export const formatoKcal = (kcal: number) => miles.format(kcal);
export const formatoDecimal = (n: number) => decimal.format(n);

/** Cantidad de porciones de a ½: 1,5 → "1½", 0,5 → "½", 2 → "2"; otros valores con coma. */
export function textoPorciones(cantidad: number): string {
  const entero = Math.floor(cantidad);
  const resto = Math.round((cantidad - entero) * 100) / 100;
  if (resto === 0) return String(entero);
  if (resto === 0.5) return entero === 0 ? "½" : `${entero}½`;
  return decimal.format(cantidad);
}

/** "½ porción", "1 porción", "1½ porciones" (recetas, C-24). */
export function textoPorcionesReceta(cantidad: number): string {
  return t(cantidad <= 1 ? "diario.porcionReceta" : "diario.porcionesReceta", { n: textoPorciones(cantidad) });
}

/**
 * "1 taza · 244 g". Si el nombre ya empieza con un número (porciones de alimentos propios,
 * C-24: "100 g", "1 unidad"), no antepone otro: "100 g", "2 × 100 g · 200 g"; y no repite
 * los gramos cuando coinciden con el nombre.
 */
export function textoPorcionNombrada(cantidad: number, nombre: string, gramos: number): string {
  const textoGramos = `${decimal.format(gramos)} g`;
  const conNumero = /^\d/.test(nombre.trim());
  const porcion = !conNumero ? `${textoPorciones(cantidad)} ${nombre}` : cantidad === 1 ? nombre : `${textoPorciones(cantidad)} × ${nombre}`;
  return porcion === textoGramos ? textoGramos : `${porcion} · ${textoGramos}`;
}

export function textoCantidad(item: Pick<ItemDiario, "porcionNombre" | "cantidadPorciones" | "gramos" | "origen"> & { recetaId?: string | null }): string {
  if (item.origen === "rapida" || item.gramos === null) return t("diario.cargaRapida");
  const gramos = `${decimal.format(item.gramos)} g`;
  if (item.recetaId && item.cantidadPorciones !== null) return `${textoPorcionesReceta(item.cantidadPorciones)} · ${gramos}`;
  if (item.porcionNombre === null || item.cantidadPorciones === null) return gramos;
  return textoPorcionNombrada(item.cantidadPorciones, item.porcionNombre, item.gramos);
}

const ERRORES = ["SIN_CONEXION", "DATOS_INVALIDOS", "SIN_ACCESO_NUTRICION", "ALIMENTO_NO_PERMITIDO", "PORCION_NO_PERMITIDA", "RECETA_NO_PERMITIDA", "FOTO_AJENA", "FOTO_NO_DISPONIBLE", "ANALISIS_NO_LISTO", "CODIGO_REPETIDO"] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: string): v is ErrorConocido => (ERRORES as readonly string[]).includes(v);

export function mensajeDeDiario(codigo: string): string {
  return esConocido(codigo) ? t(`erroresDiario.${codigo}`) : t("erroresDiario.generico");
}

/** Error de PostgREST → código del diario: la RLS (sin consentimiento vigente) o el código que levanta la base. */
function codigoDeError(error: { code?: string; message: string }): string {
  if (error.code === "42501") return "SIN_ACCESO_NUTRICION";
  return error.message;
}

export type Resultado<T = undefined> = ({ ok: true } & (T extends undefined ? unknown : { dato: T })) | { ok: false; codigo: string; mensaje: string };

const fallo = (codigo: string) => ({ ok: false as const, codigo, mensaje: mensajeDeDiario(codigo) });

/** Corre una escritura: sin red avisa antes; si falla, distingue el corte de un error de la base. */
export async function escribir(accion: () => PromiseLike<{ error: { code?: string; message: string } | null }>): Promise<Resultado> {
  const r = await escribirConDato(accion);
  return r.ok ? { ok: true } : r;
}

/** Como escribir, pero devuelve lo que contesta la base (C-24: el id guardado). */
export async function escribirConDato<T>(accion: () => PromiseLike<{ data?: T | null; error: { code?: string; message: string } | null }>): Promise<Resultado<T>> {
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  const { data, error } = await accion();
  if (!error) return { ok: true, dato: data as T } as Resultado<T>;
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  return fallo(codigoDeError(error));
}

// ---------------------------------------------------------------- lecturas

export async function traerDia(gimnasioId: string, usuarioId: string, fecha: FechaISO): Promise<ItemDiario[]> {
  const { data, error } = await supabase
    .from("registro_comida")
    .select(
      "id, momento, item_registro_comida(id, nombre, kcal, proteinas_g, carbohidratos_g, grasas_g, alimento_id, receta_id, porcion_id, cantidad_porciones, gramos, origen, gramos_dieta, creado_en, porcion_alimento(nombre))",
    )
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .eq("fecha_local", fecha)
    .is("borrado_en", null);
  if (error) throw new Error(error.message);
  return itemsDesdeServidor((data ?? []) as FilaComida[]);
}

export async function traerAgua(gimnasioId: string, usuarioId: string, fecha: FechaISO): Promise<AguaDelDia> {
  const { data, error } = await supabase
    .from("registro_agua")
    .select("id, ml, creado_en")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .eq("fecha_local", fecha);
  if (error) throw new Error(error.message);
  return aguaDesdeServidor(data ?? []);
}

export interface Porcion {
  id: string;
  nombre: string;
  gramos: number;
}

const porcionesSchema = z.array(z.object({ id: z.string(), nombre: z.string(), gramos: z.number() }));

export const leerPorciones = (valor: unknown): Porcion[] => {
  const r = porcionesSchema.safeParse(valor);
  return r.success ? r.data : [];
};

export interface AlimentoEncontrado extends ValoresPor100g {
  id: string;
  nombre: string;
  marca: string | null;
  fuente: string;
  porciones: Porcion[];
}

export const TEXTO_MINIMO = 2;

export async function buscarAlimentos(gimnasioId: string, texto: string): Promise<AlimentoEncontrado[]> {
  const limpio = texto.trim();
  if (limpio.length < TEXTO_MINIMO) return [];
  const { data, error } = await supabase.rpc("buscar_alimentos", { p_gimnasio: gimnasioId, p_texto: limpio.slice(0, 60) });
  if (error) throw new Error(error.message);
  return (data ?? []).map((f) => ({
    id: f.id,
    nombre: f.nombre,
    marca: f.marca,
    fuente: f.fuente,
    kcal100g: f.kcal_100g,
    proteinas100g: f.proteinas_100g,
    carbohidratos100g: f.carbohidratos_100g,
    grasas100g: f.grasas_100g,
    porciones: leerPorciones(f.porciones),
  }));
}

export interface AlimentoReciente extends ValoresPor100g {
  alimentoId: string;
  nombre: string;
  porcionId: string | null;
  porcionNombre: string | null;
  cantidadPorciones: number | null;
  gramos: number;
  porciones: Porcion[];
}

export async function traerRecientes(gimnasioId: string): Promise<AlimentoReciente[]> {
  const { data, error } = await supabase.rpc("alimentos_recientes", { p_gimnasio: gimnasioId });
  if (error) throw new Error(error.message);
  return (data ?? []).map((f) => ({
    alimentoId: f.alimento_id,
    nombre: f.nombre,
    kcal100g: f.kcal_100g,
    proteinas100g: f.proteinas_100g,
    carbohidratos100g: f.carbohidratos_100g,
    grasas100g: f.grasas_100g,
    porcionId: f.porcion_id,
    porcionNombre: f.porcion_nombre,
    cantidadPorciones: f.cantidad_porciones,
    gramos: f.gramos,
    porciones: leerPorciones(f.porciones),
  }));
}

/** Datos de un alimento para el detalle (abrir uno ya cargado para editarlo). */
export async function traerAlimento(alimentoId: string): Promise<(ValoresPor100g & { nombre: string; fuente: string; porciones: Porcion[] }) | null> {
  const { data, error } = await supabase
    .from("alimento")
    .select("nombre, fuente, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, porcion_alimento(id, nombre, gramos)")
    .eq("id", alimentoId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    nombre: data.nombre,
    fuente: data.fuente,
    kcal100g: data.kcal_100g,
    proteinas100g: data.proteinas_100g,
    carbohidratos100g: data.carbohidratos_100g,
    grasas100g: data.grasas_100g,
    porciones: leerPorciones(data.porcion_alimento),
  };
}

// ---------------------------------------------------------------- escrituras

/** Lo que se agrega: porción y cantidad, gramos, o carga rápida (D1). */
export type ItemNuevo =
  | { alimentoId: string; porcionId: string; cantidadPorciones: number }
  | { alimentoId: string; gramos: number }
  | { recetaId: string; cantidadPorciones: number }
  | { nombre: string; kcal: number; proteinas?: number; carbohidratos?: number; grasas?: number };

export function agregarAComida(gimnasioId: string, fecha: FechaISO, momento: MomentoComida, item: ItemNuevo): Promise<Resultado> {
  return escribir(() => supabase.rpc("agregar_a_comida", { p_gimnasio: gimnasioId, p_fecha: fecha, p_momento: momento, p_item: item }));
}

/** Alimento: porción o gramos. Receta (C-24): solo la cantidad de porciones. */
export type CambioItem = { porcionId: string; cantidadPorciones: number } | { gramos: number } | { cantidadPorciones: number };

/** El trigger de C-20 recalcula el snapshot al actualizar. */
export function editarItem(itemId: string, cambio: CambioItem): Promise<Resultado> {
  const fila =
    "gramos" in cambio
      ? { porcion_id: null, cantidad_porciones: null, gramos: cambio.gramos }
      : "porcionId" in cambio
        ? { porcion_id: cambio.porcionId, cantidad_porciones: cambio.cantidadPorciones, gramos: null }
        : { cantidad_porciones: cambio.cantidadPorciones };
  return escribir(() => supabase.from("item_registro_comida").update(fila).eq("id", itemId));
}

export function borrarItem(itemId: string): Promise<Resultado> {
  return escribir(() => supabase.from("item_registro_comida").delete().eq("id", itemId));
}

export function sumarVaso(gimnasioId: string, usuarioId: string, fecha: FechaISO): Promise<Resultado> {
  return escribir(() =>
    supabase.from("registro_agua").insert({ gimnasio_id: gimnasioId, usuario_id: usuarioId, fecha_local: fecha, ml: VASO_ML }),
  );
}

export function quitarToma(tomaId: string): Promise<Resultado> {
  return escribir(() => supabase.from("registro_agua").delete().eq("id", tomaId));
}
