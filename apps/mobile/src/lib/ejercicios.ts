import type { Database, EjercicioPersonalizado, Equipamiento, Musculo, TipoEjercicio } from "@app/shared";
import { randomUUID } from "expo-crypto";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { supabase } from "@/lib/supabase";

/**
 * Biblioteca de ejercicios (C-11, design D2 y D6). Todo el acceso a datos de ejercicios pasa por acá:
 * traduce columnas ↔ camelCase y los errores de Postgres a códigos de la app.
 */
export const TAMANIO_PAGINA = 30;
export const BUCKET_MEDIA = "ejercicios-media";
const LADO_MAYOR_FOTO = 1280;
const CALIDAD_FOTO = 0.8;
/** Vida del enlace firmado de una foto, en segundos (D6). */
export const VIDA_URL_FIRMADA_S = 600;

type Ambito = Database["public"]["Enums"]["ambito_ejercicio"];

export interface FilaEjercicio {
  id: string;
  ambito: Ambito;
  gimnasio_id: string | null;
  usuario_id: string | null;
  nombre: string;
  equipamiento: Equipamiento;
  musculo_primario: Musculo;
  musculos_secundarios: Musculo[];
  tipo: TipoEjercicio;
  instrucciones: string | null;
  errores_comunes: string | null;
  media_path: string | null;
  duplicado_de: string | null;
}

export interface Ejercicio {
  id: string;
  ambito: Ambito;
  gimnasioId: string | null;
  usuarioId: string | null;
  nombre: string;
  equipamiento: Equipamiento;
  musculoPrimario: Musculo;
  musculosSecundarios: Musculo[];
  tipo: TipoEjercicio;
  instrucciones: string | null;
  erroresComunes: string | null;
  mediaPath: string | null;
  duplicadoDe: string | null;
}

const COLUMNAS =
  "id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo, instrucciones, errores_comunes, media_path, duplicado_de";

export function desdeFila(f: FilaEjercicio): Ejercicio {
  return {
    id: f.id,
    ambito: f.ambito,
    gimnasioId: f.gimnasio_id,
    usuarioId: f.usuario_id,
    nombre: f.nombre,
    equipamiento: f.equipamiento,
    musculoPrimario: f.musculo_primario,
    musculosSecundarios: f.musculos_secundarios,
    tipo: f.tipo,
    instrucciones: f.instrucciones,
    erroresComunes: f.errores_comunes,
    mediaPath: f.media_path,
    duplicadoDe: f.duplicado_de,
  };
}

export function aColumnas(d: EjercicioPersonalizado) {
  return {
    nombre: d.nombre,
    equipamiento: d.equipamiento,
    musculo_primario: d.musculoPrimario,
    musculos_secundarios: d.musculosSecundarios,
    tipo: d.tipo,
    instrucciones: d.instrucciones ?? null,
    errores_comunes: d.erroresComunes ?? null,
  };
}

/** Editar y borrar: solo los ejercicios personales de la persona (los demás solo se duplican). */
export function esAccionPropia(e: Ejercicio, usuarioId: string | null | undefined): boolean {
  return e.ambito === "personal" && !!usuarioId && e.usuarioId === usuarioId;
}

export interface FiltrosBusqueda {
  gimnasioId: string;
  texto: string;
  equipamientos: readonly Equipamiento[];
  musculos: readonly Musculo[];
}

export function parametrosDeBusqueda(f: FiltrosBusqueda, pagina: number) {
  const texto = f.texto.trim();
  return {
    p_gimnasio: f.gimnasioId,
    p_texto: texto || undefined,
    p_equipamientos: f.equipamientos.length ? [...f.equipamientos] : undefined,
    p_musculos: f.musculos.length ? [...f.musculos] : undefined,
    p_limite: TAMANIO_PAGINA,
    p_desde: pagina * TAMANIO_PAGINA,
  };
}

export const CODIGOS_ERROR = [
  "NOMBRE_REPETIDO",
  "SIN_PERMISO",
  "CADENA_SUSPENDIDA",
  "EJERCICIO_INEXISTENTE",
  "SIN_CONEXION",
  "DESCONOCIDO",
] as const;
export type CodigoErrorEjercicio = (typeof CODIGOS_ERROR)[number];

export class ErrorEjercicio extends Error {
  constructor(readonly codigo: CodigoErrorEjercicio) {
    super(codigo);
    this.name = "ErrorEjercicio";
  }
}

const RED = /network request failed|failed to fetch|networkerror|load failed|fetch failed/i;

export function codigoDeError(error: unknown): CodigoErrorEjercicio {
  if (error instanceof ErrorEjercicio) return error.codigo;
  if (typeof error !== "object" || error === null) return "DESCONOCIDO";
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  const message = "message" in error && typeof error.message === "string" ? error.message : "";
  if (code === "23505") return "NOMBRE_REPETIDO";
  if (message === "CADENA_SUSPENDIDA") return "CADENA_SUSPENDIDA";
  if (message === "EJERCICIO_INEXISTENTE") return "EJERCICIO_INEXISTENTE";
  if (code === "42501" || message === "SIN_PERMISO") return "SIN_PERMISO";
  if (RED.test(message)) return "SIN_CONEXION";
  return "DESCONOCIDO";
}

const fallar = (error: unknown): never => {
  throw new ErrorEjercicio(codigoDeError(error));
};

export function rutaDeFoto(gimnasioId: string, usuarioId: string, archivo: string): string {
  return `${gimnasioId}/${usuarioId}/${archivo}.jpg`;
}

/** Tamaño al que se reduce una foto para que su lado mayor no pase de 1280 px; null si ya entra. */
export function redimension(ancho: number, alto: number): { width: number } | { height: number } | null {
  if (Math.max(ancho, alto) <= LADO_MAYOR_FOTO) return null;
  return ancho >= alto ? { width: LADO_MAYOR_FOTO } : { height: LADO_MAYOR_FOTO };
}

// ---------------------------------------------------------------------------
// Acceso a Supabase
// ---------------------------------------------------------------------------

export async function buscarEjercicios(f: FiltrosBusqueda, pagina: number): Promise<Ejercicio[]> {
  const { data, error } = await supabase.rpc("buscar_ejercicios", parametrosDeBusqueda(f, pagina));
  if (error) fallar(error);
  return (data ?? []).map(desdeFila);
}

export async function obtenerEjercicio(id: string): Promise<Ejercicio> {
  const { data, error } = await supabase.from("ejercicio").select(COLUMNAS).eq("id", id).is("borrado_en", null).maybeSingle();
  if (error) fallar(error);
  if (!data) throw new ErrorEjercicio("EJERCICIO_INEXISTENTE");
  return desdeFila(data);
}

export async function crearEjercicio(
  gimnasioId: string,
  usuarioId: string,
  datos: EjercicioPersonalizado,
  mediaPath: string | null,
): Promise<string> {
  const { data, error } = await supabase
    .from("ejercicio")
    .insert({ ...aColumnas(datos), ambito: "personal", gimnasio_id: gimnasioId, usuario_id: usuarioId, media_path: mediaPath })
    .select("id")
    .single();
  if (error) fallar(error);
  return data!.id;
}

export async function editarEjercicio(id: string, datos: EjercicioPersonalizado, mediaPath: string | null): Promise<void> {
  const { error } = await supabase.from("ejercicio").update({ ...aColumnas(datos), media_path: mediaPath }).eq("id", id);
  if (error) fallar(error);
}

export async function duplicarEjercicio(id: string, gimnasioId: string): Promise<string> {
  const { data, error } = await supabase.rpc("duplicar_ejercicio", { p_ejercicio: id, p_gimnasio: gimnasioId });
  if (error) fallar(error);
  return data as string;
}

/** Borrado lógico (D4). */
export async function borrarEjercicio(id: string): Promise<void> {
  const { error } = await supabase.from("ejercicio").update({ borrado_en: new Date().toISOString() }).eq("id", id);
  if (error) fallar(error);
}

/** Reduce y comprime la foto elegida (D6) y la sube a la carpeta de la persona. Devuelve la ruta. */
export async function subirFoto(
  gimnasioId: string,
  usuarioId: string,
  foto: { uri: string; width: number; height: number },
): Promise<string> {
  try {
    const tamanio = redimension(foto.width, foto.height);
    const reducida = await manipulateAsync(foto.uri, tamanio ? [{ resize: tamanio }] : [], {
      compress: CALIDAD_FOTO,
      format: SaveFormat.JPEG,
    });
    const bytes = await (await fetch(reducida.uri)).arrayBuffer();
    const ruta = rutaDeFoto(gimnasioId, usuarioId, randomUUID());
    const { error } = await supabase.storage.from(BUCKET_MEDIA).upload(ruta, bytes, { contentType: "image/jpeg" });
    if (error) fallar(error);
    return ruta;
  } catch (e) {
    return fallar(e);
  }
}

/**
 * Borra una foto propia que ya no usa ningún ejercicio (D6). Si es de un original duplicado,
 * no es de la persona: la política no la deja borrar y no se intenta.
 */
export async function borrarFotoSinUso(ruta: string, usuarioId: string): Promise<void> {
  if (ruta.split("/")[1] !== usuarioId) return;
  const { count } = await supabase
    .from("ejercicio")
    .select("id", { count: "exact", head: true })
    .eq("media_path", ruta)
    .is("borrado_en", null);
  if (count === 0) await supabase.storage.from(BUCKET_MEDIA).remove([ruta]);
}

export async function urlFirmada(ruta: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET_MEDIA).createSignedUrl(ruta, VIDA_URL_FIRMADA_S);
  if (error) fallar(error);
  return data!.signedUrl;
}
