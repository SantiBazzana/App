import AsyncStorage from "@react-native-async-storage/async-storage";
import { fechaLocal, misComentariosDesdeServidor, noLeidosDesdeServidor, type MiComentario, type NoLeidos } from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import { supabase } from "./supabase";

/**
 * Comentarios del entrenador en la app (C-40, design D6 y D8). El servidor devuelve el nombre del
 * autor (nunca el email) y si cada comentario está leído; marcar leído es solo del socio.
 */

export const COMENTARIOS_POR_PAGINA = 20;
const DIA_MS = 86_400_000;

// ---------------------------------------------------------------------------------------------
// Servidor
// ---------------------------------------------------------------------------------------------

export interface CursorComentarios {
  creadoEn: string;
  id: string;
}

export async function traerMisComentarios(gimnasioId: string, cursor: CursorComentarios | null): Promise<MiComentario[]> {
  const { data, error } = await supabase.rpc("mis_comentarios", {
    p_gimnasio: gimnasioId,
    p_antes_creado: cursor?.creadoEn,
    p_antes_id: cursor?.id,
    p_limite: COMENTARIOS_POR_PAGINA,
  });
  if (error) throw error;
  return misComentariosDesdeServidor(data);
}

export async function traerNoLeidos(gimnasioId: string): Promise<NoLeidos> {
  const { data, error } = await supabase.rpc("comentarios_no_leidos", { p_gimnasio: gimnasioId });
  if (error) throw error;
  return noLeidosDesdeServidor(data);
}

export async function marcarLeidos(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.rpc("marcar_comentarios_leidos", { p_ids: [...ids] });
  if (error) throw error;
}

// ---------------------------------------------------------------------------------------------
// Copia en el teléfono: lo último que bajó, para mirar sin conexión (spec comentarios-en-la-app)
// ---------------------------------------------------------------------------------------------

const clave = (usuarioId: string, gimnasioId: string) => `comentarios:${usuarioId}:${gimnasioId}`;
const copiaSchema = z.array(
  z.object({
    id: z.string(),
    texto: z.string(),
    creadoEn: z.string(),
    editado: z.boolean(),
    leido: z.boolean(),
    entrenamientoId: z.string(),
    entrenamientoTitulo: z.string(),
    entrenamientoInicio: z.string(),
    autorNombre: z.string().nullable(),
    autorApellido: z.string().nullable(),
  }),
);

export async function guardarEnTelefono(usuarioId: string, gimnasioId: string, comentarios: readonly MiComentario[]): Promise<void> {
  await AsyncStorage.setItem(clave(usuarioId, gimnasioId), JSON.stringify(comentarios));
}

export async function leerDelTelefono(usuarioId: string, gimnasioId: string): Promise<MiComentario[]> {
  const crudo = await AsyncStorage.getItem(clave(usuarioId, gimnasioId));
  if (!crudo) return [];
  try {
    const r = copiaSchema.safeParse(JSON.parse(crudo));
    return r.success ? r.data : [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------------------------

export function nombreDeAutor(nombre: string | null, apellido: string | null): string {
  const n = nombre?.trim();
  if (!n) return t("comentarios.sinNombre");
  const inicial = apellido?.trim()[0];
  return inicial ? t("comentarios.autor", { nombre: n, inicial: inicial.toLocaleUpperCase("es") }) : n;
}

const mayuscula = (s: string) => (s ? s[0]!.toLocaleUpperCase("es") + s.slice(1) : s);
const partes = (iso: string, zona: string, opciones: Intl.DateTimeFormatOptions) => {
  const p = new Intl.DateTimeFormat("es-AR", { timeZone: zona, ...opciones }).formatToParts(new Date(iso));
  return (tipo: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === tipo)?.value ?? "";
};
const diaLargo = (iso: string, zona: string) => {
  const de = partes(iso, zona, { weekday: "long", day: "numeric", month: "numeric" });
  return `${de("weekday")} ${de("day")}/${de("month")}`;
};

/** "Hoy, 9:02", "Ayer, 20:14" o "Martes 8/12". */
export function cuandoComento(iso: string, ahora: Date, zona: string): string {
  const de = partes(iso, zona, { hour: "numeric", minute: "2-digit", hour12: false });
  // Hermes y Node no coinciden en el relleno de la hora: se quita el cero de adelante.
  const hora = `${Number(de("hour"))}:${de("minute")}`;
  const dias = Math.round((Date.parse(fechaLocal(ahora, zona)) - Date.parse(fechaLocal(new Date(iso), zona))) / DIA_MS);
  if (dias <= 0) return t("comentarios.hoyA", { hora });
  if (dias === 1) return t("comentarios.ayerA", { hora });
  return mayuscula(diaLargo(iso, zona));
}

/** "Piernas pesado · jueves 10/12" */
export const textoDelEntrenamiento = (titulo: string, inicio: string, zona: string) =>
  t("comentarios.entrenamiento", { titulo, fecha: diaLargo(inicio, zona) });

export function extracto(texto: string, max = 80): string {
  const limpio = texto.trim().replace(/\s+/g, " ");
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max);
  const espacio = corte.lastIndexOf(" ");
  return `${(espacio > 0 ? corte.slice(0, espacio) : corte).trimEnd()}…`;
}

export function separarNuevos<T extends { leido: boolean }>(lista: readonly T[]): { nuevos: T[]; anteriores: T[] } {
  return { nuevos: lista.filter((c) => !c.leido), anteriores: lista.filter((c) => c.leido) };
}
