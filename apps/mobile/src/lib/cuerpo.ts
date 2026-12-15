import {
  armarValoresMedicion,
  calcularEdad,
  CODIGOS_CUERPO,
  LADO_MAX_FOTO_PROGRESO_PX,
  MAYORIA_DE_EDAD,
  URL_FIRMADA_FOTO_PROGRESO_SEGUNDOS,
  type FechaISO,
  type FotoProgreso,
  type MedicionACargar,
  type MedicionCorporal,
  type PoseFoto,
  type TipoZona,
  type ValorDeZona,
} from "@app/shared";
import { randomUUID } from "expo-crypto";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { t } from "@/i18n/t";
import type { DatosEdad } from "@/lib/consentimientos";
import { supabase } from "@/lib/supabase";
import { hayRed } from "@/offline/red";

/**
 * Cuerpo (C-34): medidas corporales y fotos de progreso. Todo es solo con conexión (design D4):
 * las escrituras pasan por RPC (la base valida rangos, edad y consentimiento) y las fotos por el
 * bucket privado `fotos-progreso`.
 */

const BUCKET = "fotos-progreso";
const CALIDAD_JPEG = 0.8;

export interface Zona {
  id: string;
  nombre: string;
  tipo: TipoZona;
  archivada: boolean;
}

export interface DatosCuerpo {
  mediciones: MedicionCorporal[];
  valoresDeZona: ValorDeZona[];
  zonas: Zona[];
  fotos: FotoProgreso[];
}

type ErrorCuerpo = (typeof CODIGOS_CUERPO)[number] | "SIN_CONEXION";
const CONOCIDOS: readonly string[] = [...CODIGOS_CUERPO, "SIN_CONEXION"];

export function mensajeDeCuerpo(codigo: string): string {
  return CONOCIDOS.includes(codigo) ? t(`erroresCuerpo.${codigo as ErrorCuerpo}`) : t("erroresCuerpo.generico");
}

export type ResultadoCuerpo<T = undefined> =
  | ({ ok: true } & (T extends undefined ? unknown : { dato: T }))
  | { ok: false; codigo: string; mensaje: string };

const fallo = (codigo: string) => ({ ok: false as const, codigo, mensaje: mensajeDeCuerpo(codigo) });

type Respuesta<T> = { data?: T | null; error: { code?: string; message: string } | null };

/** Una escritura: sin red avisa antes; si falla, distingue el corte de un rechazo de la base. */
async function escribir<T = null>(accion: () => PromiseLike<Respuesta<T>>): Promise<{ ok: true; dato: T | null } | { ok: false; codigo: string; mensaje: string }> {
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  const { data, error } = await accion();
  if (!error) return { ok: true, dato: data ?? null };
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  // Sin el permiso de la RLS (consentimiento retirado) la base contesta 42501.
  return fallo(error.code === "42501" ? "SIN_CONSENTIMIENTO" : error.message);
}

const sinDato = (r: Awaited<ReturnType<typeof escribir>>): ResultadoCuerpo => (r.ok ? { ok: true } : r);

export async function traerCuerpo(gimnasioId: string, usuarioId: string): Promise<DatosCuerpo> {
  const [medidas, zonas, fotos] = await Promise.all([
    supabase
      .from("medida_corporal")
      .select("id, fecha, peso_kg, grasa_pct, cintura_cm, cadera_cm, brazo_cm, pierna_cm, nota, valor_zona_medida(zona_id, valor)")
      .eq("gimnasio_id", gimnasioId)
      .eq("usuario_id", usuarioId)
      .order("fecha", { ascending: true }),
    supabase.from("zona_medida").select("id, nombre, tipo, archivada_en").eq("gimnasio_id", gimnasioId).eq("usuario_id", usuarioId).order("orden").order("creada_en"),
    supabase
      .from("foto_progreso")
      .select("id, fecha, pose, storage_path, confirmada_en")
      .eq("gimnasio_id", gimnasioId)
      .eq("usuario_id", usuarioId)
      .not("confirmada_en", "is", null)
      .order("fecha", { ascending: false }),
  ]);
  if (medidas.error) throw new Error(medidas.error.message);
  if (zonas.error) throw new Error(zonas.error.message);
  if (fotos.error) throw new Error(fotos.error.message);
  const filas = medidas.data ?? [];
  return {
    mediciones: filas.map(({ valor_zona_medida: _v, ...m }) => ({ ...m, peso_kg: num(m.peso_kg), grasa_pct: num(m.grasa_pct), cintura_cm: num(m.cintura_cm), cadera_cm: num(m.cadera_cm), brazo_cm: num(m.brazo_cm), pierna_cm: num(m.pierna_cm) })),
    valoresDeZona: filas.flatMap((m) => (m.valor_zona_medida ?? []).map((v) => ({ medida_id: m.id, zona_id: v.zona_id, valor: Number(v.valor) }))),
    zonas: (zonas.data ?? []).map((z) => ({ id: z.id, nombre: z.nombre, tipo: z.tipo, archivada: z.archivada_en !== null })),
    fotos: (fotos.data ?? []) as FotoProgreso[],
  };
}

const num = (v: number | string | null): number | null => (v === null ? null : Number(v));

export async function guardarMedicion(gimnasioId: string, medicion: MedicionACargar): Promise<ResultadoCuerpo> {
  return sinDato(
    await escribir(() =>
      supabase.rpc("guardar_medida", {
        p_gimnasio: gimnasioId,
        p_fecha: medicion.fecha,
        p_valores: armarValoresMedicion(medicion),
        p_nota: medicion.nota ?? undefined,
      }),
    ),
  );
}

export async function borrarMedicion(medidaId: string): Promise<ResultadoCuerpo> {
  return sinDato(await escribir(() => supabase.rpc("borrar_medida", { p_id: medidaId })));
}

export async function crearZona(gimnasioId: string, nombre: string, tipo: TipoZona): Promise<ResultadoCuerpo> {
  return sinDato(await escribir(() => supabase.rpc("crear_zona_medida", { p_gimnasio: gimnasioId, p_nombre: nombre, p_tipo: tipo })));
}

export async function renombrarZona(zonaId: string, nombre: string): Promise<ResultadoCuerpo> {
  return sinDato(await escribir(() => supabase.rpc("renombrar_zona_medida", { p_zona: zonaId, p_nombre: nombre })));
}

/** Una zona con valores se archiva (el historial se conserva); una sin valores se borra. */
export async function archivarZona(zonaId: string): Promise<ResultadoCuerpo<"archivada" | "borrada">> {
  const r = await escribir<string>(() => supabase.rpc("archivar_zona_medida", { p_zona: zonaId }));
  if (!r.ok) return r;
  return { ok: true, dato: r.dato === "borrada" ? "borrada" : "archivada" };
}

export async function restaurarZona(zonaId: string): Promise<ResultadoCuerpo> {
  return sinDato(await escribir(() => supabase.rpc("restaurar_zona_medida", { p_zona: zonaId })));
}

// ---------------------------------------------------------------- fotos

export interface FotoElegida {
  uri: string;
  width: number;
  height: number;
}

/** Las fotos de progreso son solo para mayores de 18, aun con la autorización del tutor (design D3). */
export function edadParaFotos({ fechaNacimiento }: DatosEdad, hoy: string): "mayor" | "menor" | "sin_fecha" {
  if (!fechaNacimiento) return "sin_fecha";
  return calcularEdad(fechaNacimiento, hoy) >= MAYORIA_DE_EDAD ? "mayor" : "menor";
}

async function reducir(foto: FotoElegida): Promise<ArrayBuffer> {
  const grande = Math.max(foto.width, foto.height) > LADO_MAX_FOTO_PROGRESO_PX;
  const resize = foto.width >= foto.height ? { width: LADO_MAX_FOTO_PROGRESO_PX } : { height: LADO_MAX_FOTO_PROGRESO_PX };
  // Reescribir el JPEG deja afuera los datos EXIF (ubicación, dispositivo).
  const reducida = await manipulateAsync(foto.uri, grande ? [{ resize }] : [], { compress: CALIDAD_JPEG, format: SaveFormat.JPEG });
  return (await fetch(reducida.uri)).arrayBuffer();
}

/**
 * Registra, sube y confirma (design D5). Si la subida falla se borra la fila; si el corte llega
 * entre la subida y la confirmación, la limpieza diaria se lleva lo que quedó sin confirmar.
 */
export async function subirFoto(gimnasioId: string, foto: FotoElegida, fecha: FechaISO, pose: PoseFoto | null): Promise<ResultadoCuerpo> {
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  const id = randomUUID();
  const registro = await escribir<{ id: string; storage_path: string }>(() =>
    supabase.rpc("registrar_foto_progreso", { p_gimnasio: gimnasioId, p_fecha: fecha, p_pose: pose ?? undefined, p_id: id }) as unknown as PromiseLike<Respuesta<{ id: string; storage_path: string }>>,
  );
  if (!registro.ok) return registro;
  const ruta = registro.dato?.storage_path;
  if (!ruta) return fallo("FOTO_INVALIDA");
  try {
    const bytes = await reducir(foto);
    const subida = await supabase.storage.from(BUCKET).upload(ruta, bytes, { contentType: "image/jpeg" });
    if (subida.error) throw new Error(subida.error.message);
  } catch {
    await supabase.rpc("borrar_foto_progreso", { p_id: id });
    return fallo((await hayRed()) ? "SUBIDA_FALLIDA" : "SIN_CONEXION");
  }
  return sinDato(await escribir(() => supabase.rpc("confirmar_foto_progreso", { p_id: id })));
}

export async function cambiarFoto(fotoId: string, fecha: FechaISO, pose: PoseFoto | null): Promise<ResultadoCuerpo> {
  return sinDato(await escribir(() => supabase.rpc("cambiar_foto_progreso", { p_id: fotoId, p_fecha: fecha, p_pose: pose ?? undefined })));
}

/** Primero el archivo y después la fila: si Storage falla, la fila queda y se puede repetir. */
export async function borrarFoto(fotoId: string, ruta: string): Promise<ResultadoCuerpo> {
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  const { error } = await supabase.storage.from(BUCKET).remove([ruta]);
  if (error) return fallo("SUBIDA_FALLIDA");
  return sinDato(await escribir(() => supabase.rpc("borrar_foto_progreso", { p_id: fotoId })));
}

/** Enlaces firmados de 10 minutos, por ruta. */
export async function urlsDeFotosProgreso(rutas: readonly string[]): Promise<Record<string, string>> {
  if (rutas.length === 0) return {};
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls([...rutas], URL_FIRMADA_FOTO_PROGRESO_SEGUNDOS);
  const urls: Record<string, string> = {};
  for (const f of data ?? []) if (f.path && f.signedUrl) urls[f.path] = f.signedUrl;
  return urls;
}

/** "2026-12-15" → "15/12/2026", sin pasar por Date (que lo leería en UTC y correría el día). */
export function fechaDeCuerpo(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${Number(dia)}/${Number(mes)}/${anio}`;
}
