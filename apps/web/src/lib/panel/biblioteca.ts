import {
  EQUIPAMIENTOS,
  MUSCULOS,
  TIPOS_EJERCICIO,
  equipamientoSchema,
  musculoSchema,
  tipoEjercicioSchema,
  type Equipamiento,
  type Musculo,
  type TipoEjercicio,
} from "@app/shared";
import { z } from "zod";
import { error, sinError, validar, type Supabase } from "@/lib/invitaciones/nucleo";
import { extensionDeFoto, fotoValida, MAX_EJERCICIOS_POR_MAQUINA } from "./biblioteca-limites";

export { extensionDeFoto, fotoValida, MAX_BYTES_FOTO, MAX_EJERCICIOS_POR_MAQUINA, TIPOS_DE_FOTO } from "./biblioteca-limites";

/**
 * Sección Biblioteca del panel (C-38, design D1–D4). Escribe directo en las tablas: la RLS de C-09
 * (`puede_escribir_ejercicio`, `puede_gestionar_maquina`) y las políticas del bucket `maquinas` deciden
 * quién puede. La lectura de máquinas exige además el módulo encendido (D5).
 */

export const EJERCICIOS_POR_PAGINA = 25;

export const VISTAS_DE_BIBLIOTECA = ["ejercicios", "maquinas"] as const;
export type VistaDeBiblioteca = (typeof VISTAS_DE_BIBLIOTECA)[number];

export interface FiltrosDeBiblioteca {
  vista: VistaDeBiblioteca;
  busqueda: string;
  equipamiento: Equipamiento | null;
  musculo: Musculo | null;
  tipo: TipoEjercicio | null;
  sedeId: string | null;
  pagina: number;
}

type Parametros = Readonly<Record<string, string | string[] | undefined>>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const UUID = z.uuid();
const de = <T extends string>(lista: readonly T[], v: string): T | null => (lista as readonly string[]).includes(v) ? (v as T) : null;

/** Lee los filtros de la URL; sin el módulo no hay pestaña de máquinas (D1). */
export function filtrosDeBiblioteca(p: Parametros, moduloMaquinas: boolean): FiltrosDeBiblioteca {
  const vista = de(VISTAS_DE_BIBLIOTECA, uno(p.vista)) ?? "ejercicios";
  const sede = uno(p.sede);
  const pagina = Number.parseInt(uno(p.pagina), 10);
  return {
    vista: vista === "maquinas" && !moduloMaquinas ? "ejercicios" : vista,
    busqueda: uno(p.q).trim().slice(0, 100),
    equipamiento: de(EQUIPAMIENTOS, uno(p.equipamiento)),
    musculo: de(MUSCULOS, uno(p.musculo)),
    tipo: de(TIPOS_EJERCICIO, uno(p.tipo)),
    sedeId: UUID.safeParse(sede).success ? sede : null,
    pagina: Number.isFinite(pagina) && pagina > 0 ? Math.min(pagina, 10_000) : 1,
  };
}

/** URL de la sección con los filtros, sin los valores por defecto. */
export function urlDeBiblioteca(slug: string, f: Partial<FiltrosDeBiblioteca>): string {
  const q = new URLSearchParams();
  if (f.vista && f.vista !== "ejercicios") q.set("vista", f.vista);
  if (f.busqueda) q.set("q", f.busqueda);
  if (f.equipamiento) q.set("equipamiento", f.equipamiento);
  if (f.musculo) q.set("musculo", f.musculo);
  if (f.tipo) q.set("tipo", f.tipo);
  if (f.sedeId) q.set("sede", f.sedeId);
  if (f.pagina && f.pagina > 1) q.set("pagina", String(f.pagina));
  const s = q.toString();
  return `/panel/${slug}/biblioteca${s ? `?${s}` : ""}`;
}

/** "K7P2QX9MHT4W" → "K7P2 QX9M HT4W", para leerlo y tipearlo sin perderse. */
export function codigoLegible(codigo: string): string {
  return codigo.replace(/(.{4})(?=.)/g, "$1 ");
}

/** Contenido del QR (D4): la página pública `/m/<código>` del sitio. */
export const urlDeMaquina = (sitio: string, codigo: string) => `${sitio}/m/${encodeURIComponent(codigo)}`;

/** `%` y `_` son comodines de `ilike`: se buscan literales. */
const literal = (texto: string) => texto.replace(/[\\%_]/g, (c) => `\\${c}`);

// Ejercicios del gimnasio (D2) -----------------------------------------------------

export interface EjercicioDelGimnasio {
  id: string;
  nombre: string;
  equipamiento: Equipamiento;
  musculoPrimario: Musculo;
  musculosSecundarios: Musculo[];
  tipo: TipoEjercicio;
  instrucciones: string | null;
  erroresComunes: string | null;
}

export interface PaginaDeEjercicios {
  total: number;
  filas: EjercicioDelGimnasio[];
}

export async function listarEjercicios(supabase: Supabase, gimnasioId: string, f: FiltrosDeBiblioteca): Promise<PaginaDeEjercicios> {
  let q = supabase
    .from("ejercicio")
    .select("id, nombre, equipamiento, musculo_primario, musculos_secundarios, tipo, instrucciones, errores_comunes", { count: "exact" })
    .eq("ambito", "gimnasio")
    .eq("gimnasio_id", gimnasioId)
    .is("borrado_en", null);
  if (f.busqueda) q = q.ilike("nombre", `%${literal(f.busqueda)}%`);
  if (f.equipamiento) q = q.eq("equipamiento", f.equipamiento);
  if (f.tipo) q = q.eq("tipo", f.tipo);
  if (f.musculo) q = q.or(`musculo_primario.eq.${f.musculo},musculos_secundarios.cs.{${f.musculo}}`);
  const desde = (f.pagina - 1) * EJERCICIOS_POR_PAGINA;
  const r = await q.order("nombre").range(desde, desde + EJERCICIOS_POR_PAGINA - 1);
  if (r.error) throw r.error;
  return {
    total: r.count ?? 0,
    filas: r.data.map((e) => ({
      id: e.id,
      nombre: e.nombre,
      equipamiento: e.equipamiento,
      musculoPrimario: e.musculo_primario,
      musculosSecundarios: e.musculos_secundarios,
      tipo: e.tipo,
      instrucciones: e.instrucciones,
      erroresComunes: e.errores_comunes,
    })),
  };
}

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

const datosDeEjercicio = z
  .object({
    nombre: z.string().trim().min(1).max(80),
    equipamiento: equipamientoSchema,
    musculoPrimario: musculoSchema,
    musculosSecundarios: z.array(musculoSchema).max(MUSCULOS.length),
    tipo: tipoEjercicioSchema,
    instrucciones: opcional(4000),
    erroresComunes: opcional(4000),
  })
  .refine((d) => !d.musculosSecundarios.includes(d.musculoPrimario), { path: ["musculosSecundarios"] });

const codigosDeEjercicio = {
  nombre: "NOMBRE_EJERCICIO_INVALIDO",
  equipamiento: "EQUIPAMIENTO_INVALIDO",
  musculoPrimario: "MUSCULO_INVALIDO",
  musculosSecundarios: "SECUNDARIO_REPETIDO",
  tipo: "TIPO_INVALIDO",
  instrucciones: "TEXTO_DEMASIADO_LARGO",
  erroresComunes: "TEXTO_DEMASIADO_LARGO",
};

/** Lo que llega del formulario, sin validar: lo valida `datosDeEjercicio`. */
export interface DatosDeEjercicio {
  nombre: string;
  equipamiento: string;
  musculoPrimario: string;
  musculosSecundarios: string[];
  tipo: string;
  instrucciones: string;
  erroresComunes: string;
}

/** Nombre repetido en la cadena (índice `ejercicio_nombre_uk`, sin acentos ni mayúsculas). */
function traducirEscritura(e: { code?: string } | null): never {
  if (e?.code === "23505") throw error("EJERCICIO_DUPLICADO");
  if (e?.code === "42501") throw error("SIN_PERMISO");
  throw e ?? error("DESCONOCIDO");
}

/** Crea (`id` null) o edita un ejercicio del gimnasio. Devuelve el id. */
export async function guardarEjercicio(supabase: Supabase, gimnasioId: string, id: string | null, datos: DatosDeEjercicio): Promise<string> {
  const d = validar(datosDeEjercicio, { ...datos, musculosSecundarios: [...new Set(datos.musculosSecundarios)] }, codigosDeEjercicio);
  const fila = {
    nombre: d.nombre,
    equipamiento: d.equipamiento,
    musculo_primario: d.musculoPrimario,
    musculos_secundarios: d.musculosSecundarios,
    tipo: d.tipo,
    instrucciones: d.instrucciones,
    errores_comunes: d.erroresComunes,
  };
  if (!id) {
    const r = await supabase.from("ejercicio").insert({ ...fila, ambito: "gimnasio", gimnasio_id: gimnasioId }).select("id").single();
    if (r.error) traducirEscritura(r.error);
    return r.data.id;
  }
  const r = await supabase.from("ejercicio").update(fila).eq("id", id).eq("ambito", "gimnasio").eq("gimnasio_id", gimnasioId).is("borrado_en", null).select("id");
  if (r.error) traducirEscritura(r.error);
  // Sin filas: la RLS no la dejó tocar o ya no existe.
  if (r.data.length === 0) throw error("EJERCICIO_INEXISTENTE");
  return id;
}

/** Borrado lógico (RN-EJ-06): los entrenamientos que lo usaron no cambian. */
export async function borrarEjercicio(supabase: Supabase, gimnasioId: string, id: string): Promise<void> {
  const r = await supabase
    .from("ejercicio")
    .update({ borrado_en: new Date().toISOString() })
    .eq("id", id)
    .eq("ambito", "gimnasio")
    .eq("gimnasio_id", gimnasioId)
    .is("borrado_en", null)
    .select("id");
  if (r.error) traducirEscritura(r.error);
  if (r.data.length === 0) throw error("EJERCICIO_INEXISTENTE");
}

/** Ejercicios no borrados del gimnasio (la cuenta de la pestaña). */
export async function contarEjercicios(supabase: Supabase, gimnasioId: string): Promise<number> {
  const r = await supabase
    .from("ejercicio")
    .select("id", { count: "exact", head: true })
    .eq("ambito", "gimnasio")
    .eq("gimnasio_id", gimnasioId)
    .is("borrado_en", null);
  if (r.error) throw r.error;
  return r.count ?? 0;
}

// Máquinas (D3) ----------------------------------------------------------------------

export interface EjercicioChico {
  id: string;
  nombre: string;
  ambito: "global" | "gimnasio";
}

export interface MaquinaDelPanel {
  id: string;
  nombre: string;
  ubicacion: string | null;
  fotoPath: string | null;
  fotoUrl: string | null;
  codigo: string;
  sedeId: string;
  sedeNombre: string;
  ejercicios: EjercicioChico[];
}

export const urlDeFoto = (supabase: Supabase, ruta: string | null) =>
  ruta ? supabase.storage.from("maquinas").getPublicUrl(ruta).data.publicUrl : null;

const ambitoChico = (a: string): "global" | "gimnasio" => (a === "global" ? "global" : "gimnasio");

/**
 * Máquinas no borradas de la cadena, por sede y nombre. `sedes` acota a las que gestiona quien mira
 * ("todas" para el Jefe); la RLS ya devuelve vacío si el módulo está apagado.
 */
export async function listarMaquinas(
  supabase: Supabase,
  gimnasioId: string,
  sedes: "todas" | readonly string[],
  filtro: { sedeId?: string | null; maquinaId?: string | null } = {},
): Promise<MaquinaDelPanel[]> {
  let q = supabase
    .from("maquina")
    .select("id, nombre, ubicacion, foto_path, codigo_qr, sede_id, sede!inner(nombre), maquina_ejercicio(ejercicio!inner(id, nombre, ambito, borrado_en))")
    .eq("gimnasio_id", gimnasioId)
    .is("borrado_en", null);
  if (sedes !== "todas") q = q.in("sede_id", [...sedes]);
  if (filtro.sedeId) q = q.eq("sede_id", filtro.sedeId);
  if (filtro.maquinaId) q = q.eq("id", filtro.maquinaId);
  const r = await q;
  if (r.error) throw r.error;
  return r.data
    .map((m) => ({
      id: m.id,
      nombre: m.nombre,
      ubicacion: m.ubicacion,
      fotoPath: m.foto_path,
      fotoUrl: urlDeFoto(supabase, m.foto_path),
      codigo: m.codigo_qr,
      sedeId: m.sede_id,
      sedeNombre: m.sede.nombre,
      ejercicios: m.maquina_ejercicio
        .map((me) => me.ejercicio)
        .filter((e) => e.borrado_en === null)
        .map((e) => ({ id: e.id, nombre: e.nombre, ambito: ambitoChico(e.ambito) }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR")),
    }))
    .sort((a, b) => a.sedeNombre.localeCompare(b.sedeNombre, "es-AR") || a.nombre.localeCompare(b.nombre, "es-AR"));
}

/** Sugerencias para sumar a una máquina: generales y del gimnasio (`buscar_ejercicios`, sin acentos). */
export async function sugerirEjercicios(supabase: Supabase, gimnasioId: string, texto: string): Promise<EjercicioChico[]> {
  const busqueda = texto.trim().slice(0, 100);
  if (busqueda.length < 2) return [];
  const filas = sinError(await supabase.rpc("buscar_ejercicios", { p_gimnasio: gimnasioId, p_texto: busqueda, p_limite: 8 }));
  return filas.filter((e) => e.ambito !== "personal").map((e) => ({ id: e.id, nombre: e.nombre, ambito: ambitoChico(e.ambito) }));
}

const datosDeMaquina = z.object({
  nombre: z.string().trim().min(1).max(80),
  sedeId: z.uuid(),
  ubicacion: opcional(120),
  ejercicios: z.array(z.uuid()).max(MAX_EJERCICIOS_POR_MAQUINA),
});
const codigosDeMaquina = {
  nombre: "NOMBRE_MAQUINA_INVALIDO",
  sedeId: "SEDE_INVALIDA",
  ubicacion: "UBICACION_INVALIDA",
  ejercicios: "DEMASIADOS_EJERCICIOS",
};

export type DatosDeMaquina = z.input<typeof datosDeMaquina>;

export interface FotoNueva {
  archivo: Blob | null;
  quitar: boolean;
}

async function borrarFoto(supabase: Supabase, ruta: string | null): Promise<void> {
  if (!ruta) return;
  const r = await supabase.storage.from("maquinas").remove([ruta]);
  if (r.error) console.error(`[biblioteca] no se pudo borrar ${ruta}: ${r.error.message}`);
}

function errorDeMaquina(e: { code?: string; message?: string } | null): never {
  if (e?.code === "42501") throw error("SIN_PERMISO");
  if (e?.message === "EJERCICIO_NO_VALIDO") throw error("EJERCICIO_NO_VALIDO");
  // La sede no es de la cadena (FK compuesta).
  if (e?.code === "23503") throw error("SEDE_INVALIDA");
  throw e ?? error("DESCONOCIDO");
}

/**
 * Crea (`id` null) o edita una máquina, deja sus ejercicios iguales a los pedidos y resuelve la foto
 * (`<gimnasio_id>/<maquina_id>/<marca de tiempo>.<ext>`). La foto anterior se borra solo si todo salió bien.
 */
export async function guardarMaquina(
  supabase: Supabase,
  gimnasioId: string,
  id: string | null,
  datos: DatosDeMaquina,
  foto: FotoNueva,
): Promise<string> {
  const d = validar(datosDeMaquina, { ...datos, ejercicios: [...new Set(datos.ejercicios)] }, codigosDeMaquina);
  if (foto.archivo && foto.archivo.size > 0 && !fotoValida(foto.archivo)) throw error("FOTO_INVALIDA");

  let maquinaId: string;
  let fotoAnterior: string | null = null;
  if (!id) {
    const r = await supabase
      .from("maquina")
      .insert({ gimnasio_id: gimnasioId, sede_id: d.sedeId, nombre: d.nombre, ubicacion: d.ubicacion })
      .select("id")
      .single();
    if (r.error) errorDeMaquina(r.error);
    maquinaId = r.data.id;
  } else {
    const actual = await supabase.from("maquina").select("id, sede_id, foto_path").eq("id", id).eq("gimnasio_id", gimnasioId).is("borrado_en", null).maybeSingle();
    if (actual.error) throw actual.error;
    if (!actual.data) throw error("MAQUINA_INEXISTENTE");
    // La sede no se cambia: el QR impreso es de esa sede (D3).
    if (actual.data.sede_id !== d.sedeId) throw error("SEDE_INVALIDA");
    const r = await supabase.from("maquina").update({ nombre: d.nombre, ubicacion: d.ubicacion }).eq("id", id).select("id");
    if (r.error) errorDeMaquina(r.error);
    if (r.data.length === 0) throw error("SIN_PERMISO");
    maquinaId = id;
    fotoAnterior = actual.data.foto_path;
  }

  await sincronizarEjercicios(supabase, maquinaId, d.ejercicios);

  if (foto.archivo && foto.archivo.size > 0) {
    const extension = extensionDeFoto(foto.archivo.type) ?? "png";
    const ruta = `${gimnasioId}/${maquinaId}/${Date.now()}.${extension}`;
    const subida = await supabase.storage.from("maquinas").upload(ruta, foto.archivo, { contentType: foto.archivo.type, upsert: false });
    if (subida.error) throw error(subida.error.message.includes("row-level security") ? "SIN_PERMISO" : "FOTO_INVALIDA", subida.error.message);
    const r = await supabase.from("maquina").update({ foto_path: ruta }).eq("id", maquinaId).select("id");
    if (r.error || r.data.length === 0) {
      await borrarFoto(supabase, ruta);
      errorDeMaquina(r.error);
    }
    await borrarFoto(supabase, fotoAnterior);
  } else if (foto.quitar && fotoAnterior) {
    const r = await supabase.from("maquina").update({ foto_path: null }).eq("id", maquinaId).select("id");
    if (r.error) errorDeMaquina(r.error);
    await borrarFoto(supabase, fotoAnterior);
  }
  return maquinaId;
}

/** Deja en `maquina_ejercicio` exactamente los pedidos (la asociación no es historial). */
async function sincronizarEjercicios(supabase: Supabase, maquinaId: string, pedidos: readonly string[]): Promise<void> {
  const actuales = await supabase.from("maquina_ejercicio").select("ejercicio_id").eq("maquina_id", maquinaId);
  if (actuales.error) throw actuales.error;
  const tenia = new Set(actuales.data.map((f) => f.ejercicio_id));
  const quitar = [...tenia].filter((e) => !pedidos.includes(e));
  const sumar = pedidos.filter((e) => !tenia.has(e));
  if (quitar.length > 0) {
    const r = await supabase.from("maquina_ejercicio").delete().eq("maquina_id", maquinaId).in("ejercicio_id", quitar);
    if (r.error) errorDeMaquina(r.error);
  }
  if (sumar.length > 0) {
    const r = await supabase.from("maquina_ejercicio").insert(sumar.map((ejercicio_id) => ({ maquina_id: maquinaId, ejercicio_id })));
    if (r.error) errorDeMaquina(r.error);
  }
}

/** Borrado lógico: el código deja de funcionar al escanear (MAQUINA_INEXISTENTE). */
export async function borrarMaquina(supabase: Supabase, gimnasioId: string, id: string): Promise<void> {
  const r = await supabase
    .from("maquina")
    .update({ borrado_en: new Date().toISOString() })
    .eq("id", id)
    .eq("gimnasio_id", gimnasioId)
    .is("borrado_en", null)
    .select("id");
  if (r.error) errorDeMaquina(r.error);
  if (r.data.length === 0) throw error("MAQUINA_INEXISTENTE");
}

/** Si la cadena tiene el módulo de máquinas con QR (lo enciende la plataforma, D7). */
export async function moduloDeMaquinas(supabase: Supabase, gimnasioId: string): Promise<boolean> {
  const r = await supabase.from("gimnasio").select("modulo_qr_maquinas").eq("id", gimnasioId).maybeSingle();
  if (r.error) throw r.error;
  return r.data?.modulo_qr_maquinas ?? false;
}
