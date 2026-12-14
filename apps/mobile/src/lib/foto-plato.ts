import {
  CALIDAD_JPEG_FOTO_IA,
  cuotaIaSchema,
  LADO_MAXIMO_FOTO_IA_PX,
  momentoComidaSchema,
  resultadoAnalisisIaSchema,
  URL_FIRMADA_FOTO_COMIDA_SEGUNDOS,
  type Database,
  type FechaISO,
  type ItemParaConfirmar,
  type MomentoComida,
  type ResultadoAnalisisIa,
} from "@app/shared";
import { randomUUID } from "expo-crypto";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { z } from "zod";
import { escribir, escribirConDato, type Resultado } from "@/lib/diario";
import { supabase } from "@/lib/supabase";
import { hayRed } from "@/offline/red";

/**
 * Foto del plato con IA (C-29, design D2–D7). La foto se registra, se sube y recién ahí se pide el
 * análisis; guardar en el diario pasa por la RPC confirmar_comida_ia.
 */

const BUCKET = "fotos-comida";

export interface FotoElegida {
  uri: string;
  width: number;
  height: number;
}

export interface AccesoIa {
  /** La cadena tiene el análisis encendido (con o sin consentimiento del socio). */
  habilitada: boolean;
  restantes: number;
  tope: number;
}

/**
 * `mi_cuota_ia` devuelve una fila y deja `restantes` en 0 mientras falta el consentimiento, que acá
 * se pide recién al tocar el botón: los que quedan salen del tope y los usados.
 */
export function accesoDesdeServidor(iaHabilitada: boolean, filas: unknown): AccesoIa {
  const [cuota] = z.tuple([cuotaIaSchema]).parse(filas);
  return { habilitada: iaHabilitada, restantes: Math.max(cuota.tope - cuota.usados, 0), tope: cuota.tope };
}

export type EstadoAnalisis = "analizando" | "reintentando" | "listo" | "error";

export interface FotoAnalizada {
  id: string;
  fecha: FechaISO | null;
  momento: MomentoComida | null;
  ruta: string;
  estado: EstadoAnalisis;
  resultado: ResultadoAnalisisIa | null;
  /** Ya confirmada o descartada: no hay nada para revisar. */
  cerrada: boolean;
}

export interface FotoPendiente {
  id: string;
  fecha: FechaISO | null;
  momento: MomentoComida | null;
  ruta: string;
  estado: EstadoAnalisis;
}

export async function traerAccesoIa(gimnasioId: string): Promise<AccesoIa> {
  const [gimnasio, cuota] = await Promise.all([
    supabase.from("gimnasio").select("ia_habilitada").eq("id", gimnasioId).maybeSingle(),
    supabase.rpc("mi_cuota_ia", { p_gimnasio: gimnasioId }),
  ]);
  if (gimnasio.error) throw new Error(gimnasio.error.message);
  if (cuota.error) throw new Error(cuota.error.message);
  return accesoDesdeServidor(gimnasio.data?.ia_habilitada === true, cuota.data);
}

async function reducir(foto: FotoElegida): Promise<ArrayBuffer> {
  const grande = Math.max(foto.width, foto.height) > LADO_MAXIMO_FOTO_IA_PX;
  const resize = foto.width >= foto.height ? { width: LADO_MAXIMO_FOTO_IA_PX } : { height: LADO_MAXIMO_FOTO_IA_PX };
  const reducida = await manipulateAsync(foto.uri, grande ? [{ resize }] : [], {
    compress: CALIDAD_JPEG_FOTO_IA,
    format: SaveFormat.JPEG,
  });
  return (await fetch(reducida.uri)).arrayBuffer();
}

export type ResultadoSubida =
  | { ok: true; fotoId: string; analisis: "listo" | "reintentando" | "error" }
  | { ok: false; codigo: "SIN_CONEXION" | "CUOTA_AGOTADA" | "ERROR" };

/**
 * Comprime, registra, sube y pide el análisis. Si la subida o el pedido no llegan a reservar el
 * análisis, no queda nada colgado: la fila se borra y la cuota no cambia.
 */
export async function analizarFoto(
  gimnasioId: string,
  foto: FotoElegida,
  fecha: FechaISO,
  momento: MomentoComida,
): Promise<ResultadoSubida> {
  if (!(await hayRed())) return { ok: false, codigo: "SIN_CONEXION" };
  const fotoId = randomUUID();
  const fallo = async (codigo: "CUOTA_AGOTADA" | "ERROR", ruta?: string): Promise<ResultadoSubida> => {
    if (ruta) await supabase.storage.from(BUCKET).remove([ruta]);
    await supabase.from("foto_comida").delete().eq("id", fotoId);
    return { ok: false, codigo: (await hayRed()) ? codigo : ("SIN_CONEXION" as const) };
  };
  try {
    const bytes = await reducir(foto);
    const alta = await supabase
      .from("foto_comida")
      // La persona (auth.uid) y la ruta las pone la base.
      .insert({ id: fotoId, gimnasio_id: gimnasioId, fecha_local: fecha, momento } as Database["public"]["Tables"]["foto_comida"]["Insert"])
      .select("storage_path")
      .single();
    if (alta.error) return fallo("ERROR");
    const ruta = alta.data.storage_path as string;
    const subida = await supabase.storage.from(BUCKET).upload(ruta, bytes, { contentType: "image/jpeg" });
    if (subida.error) return fallo("ERROR");
    const { data, error } = await supabase.functions.invoke("analizar-foto", { body: { foto_id: fotoId } });
    if (!error) {
      const estado = (data as { estado?: unknown } | null)?.estado;
      return { ok: true, fotoId, analisis: estado === "ok" ? "listo" : "reintentando" };
    }
    // Con el análisis reservado, el estado real lo dice la base (422, o un corte a mitad de camino).
    const reservado = await supabase.from("analisis_ia").select("estado").eq("foto_id", fotoId).limit(1);
    const estado = reservado.data?.[0]?.estado;
    if (estado) return { ok: true, fotoId, analisis: estado === "ok" ? "listo" : estado === "error" ? "error" : "reintentando" };
    const cuerpo = await leerCodigo(error);
    return fallo(cuerpo === "CUOTA_AGOTADA" ? "CUOTA_AGOTADA" : "ERROR", ruta);
  } catch {
    return fallo("ERROR");
  }
}

async function leerCodigo(error: unknown): Promise<string | null> {
  const contexto = (error as { context?: { json?: () => Promise<unknown> } }).context;
  try {
    const cuerpo = (await contexto?.json?.()) as { error?: { codigo?: unknown } } | undefined;
    return typeof cuerpo?.error?.codigo === "string" ? cuerpo.error.codigo : null;
  } catch {
    return null;
  }
}

const estadoDe = (estado: string | undefined): EstadoAnalisis =>
  estado === "ok" ? "listo" : estado === "error" ? "error" : estado === "reintentando" ? "reintentando" : "analizando";

export async function traerFotoAnalizada(fotoId: string): Promise<FotoAnalizada | null> {
  const { data, error } = await supabase
    .from("foto_comida")
    .select("id, fecha_local, momento, storage_path, registro_id, descartada_en, analisis_ia(estado, respuesta_json, creado_en)")
    .eq("id", fotoId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const analisis = [...(data.analisis_ia ?? [])].sort((a, b) => b.creado_en.localeCompare(a.creado_en))[0];
  const resultado = resultadoAnalisisIaSchema.safeParse(analisis?.respuesta_json);
  const estado = estadoDe(analisis?.estado);
  const momento = momentoComidaSchema.safeParse(data.momento);
  return {
    id: data.id,
    fecha: data.fecha_local,
    momento: momento.success ? momento.data : null,
    ruta: data.storage_path as string,
    // Un "ok" que no se puede leer es un error para el socio.
    estado: estado === "listo" && !resultado.success ? "error" : estado,
    resultado: resultado.success ? resultado.data : null,
    cerrada: data.registro_id !== null || data.descartada_en !== null,
  };
}

export async function traerFotosPorRevisar(gimnasioId: string): Promise<FotoPendiente[]> {
  const { data, error } = await supabase.rpc("fotos_por_revisar", { p_gimnasio: gimnasioId });
  if (error) throw new Error(error.message);
  return (data ?? []).map((f) => ({
    id: f.foto_id,
    fecha: f.fecha_local,
    momento: f.momento,
    ruta: f.storage_path,
    estado: estadoDe(f.estado),
  }));
}

export async function urlDeFotoDeComida(ruta: string): Promise<string | null> {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
  return data?.signedUrl ?? null;
}

/** El aviso y la push llevan el id del análisis; la pantalla abre su foto. */
export async function fotoDeAnalisis(analisisId: string): Promise<string | null> {
  const { data, error } = await supabase.from("analisis_ia").select("foto_id").eq("id", analisisId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.foto_id ?? null;
}

/** Si el momento ya tiene una foto, la base descarta esta y la app borra su archivo (D5). */
export async function confirmarComida(
  fotoId: string,
  fecha: FechaISO,
  momento: MomentoComida,
  items: ItemParaConfirmar[],
): Promise<Resultado> {
  const r = await escribirConDato<unknown>(() =>
    supabase.rpc("confirmar_comida_ia", { p_foto: fotoId, p_fecha: fecha, p_momento: momento, p_items: items }),
  );
  if (!r.ok) return r;
  const archivo = (r.dato as { archivoABorrar?: unknown } | null)?.archivoABorrar;
  if (typeof archivo === "string") await supabase.storage.from(BUCKET).remove([archivo]);
  return { ok: true };
}

export async function descartarFoto(fotoId: string, ruta: string): Promise<Resultado> {
  const r = await escribir(() => supabase.rpc("descartar_foto_comida", { p_foto: fotoId }));
  if (r.ok) await supabase.storage.from(BUCKET).remove([ruta]);
  return r;
}

/** Si la comida de ese día y momento ya tiene una foto (aviso antes de guardar, D5). */
export async function momentoConFoto(gimnasioId: string, usuarioId: string, fecha: FechaISO, momento: MomentoComida): Promise<boolean> {
  const { data, error } = await supabase
    .from("registro_comida")
    .select("foto_comida(id)")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .eq("fecha_local", fecha)
    .eq("momento", momento)
    .is("borrado_en", null);
  if (error) return false;
  return (data ?? []).some((c) => {
    const foto = c.foto_comida as unknown;
    return Array.isArray(foto) ? foto.length > 0 : foto !== null;
  });
}
