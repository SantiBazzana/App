import {
  ejerciciosParaGuardar,
  type Musculo,
  type PropietarioRutina,
  type Rutina,
  type TipoEjercicio,
} from "@app/shared";
import { t } from "@/i18n/t";
import { supabase } from "@/lib/supabase";

/**
 * Rutinas en la app (C-13, design D4, D8 y D10). Todo el acceso a datos de rutinas pasa por acá:
 * traduce columnas ↔ camelCase y los errores de Postgres a códigos de la app.
 */

// ---------------------------------------------------------------------------
// Resumen de una rutina (rutinas_de_la_app)
// ---------------------------------------------------------------------------

export interface FilaResumen {
  id: string;
  propietario: PropietarioRutina;
  gimnasio_id: string | null;
  autor_id: string | null;
  autor_nombre: string | null;
  es_plantilla: boolean;
  carpeta_id: string | null;
  nombre: string;
  notas: string | null;
  orden: number;
  origen_rutina_id: string | null;
  asignada: boolean;
  asignada_en: string | null;
  cantidad_ejercicios: number;
  resumen: string[] | null;
  actualizado_en: string;
}

export interface ResumenRutina {
  id: string;
  propietario: PropietarioRutina;
  gimnasioId: string | null;
  autorId: string | null;
  autorNombre: string | null;
  esPlantilla: boolean;
  carpetaId: string | null;
  nombre: string;
  notas: string | null;
  orden: number;
  origenRutinaId: string | null;
  asignada: boolean;
  asignadaEn: string | null;
  cantidadEjercicios: number;
  resumen: string[];
}

export function resumenDesdeFila(f: FilaResumen): ResumenRutina {
  return {
    id: f.id,
    propietario: f.propietario,
    gimnasioId: f.gimnasio_id,
    autorId: f.autor_id,
    autorNombre: f.autor_nombre,
    esPlantilla: f.es_plantilla,
    carpetaId: f.carpeta_id,
    nombre: f.nombre,
    notas: f.notas,
    orden: f.orden,
    origenRutinaId: f.origen_rutina_id,
    asignada: f.asignada,
    asignadaEn: f.asignada_en,
    cantidadEjercicios: f.cantidad_ejercicios,
    resumen: f.resumen ?? [],
  };
}

/** "Elena E." → "Elena", para la etiqueta "De Elena". */
export function primerNombre(autor: string | null): string | null {
  return autor ? (autor.split(" ")[0] ?? autor) : null;
}

export type TipoRutina = "propia" | "asignada" | "plantilla" | "ajena";

/** Qué puede hacer el socio con la rutina (D3). */
export function tipoDeRutina(
  r: Pick<ResumenRutina, "propietario" | "autorId" | "esPlantilla" | "asignada">,
  usuarioId: string | null,
): TipoRutina {
  if (r.propietario === "socio") return usuarioId && r.autorId === usuarioId ? "propia" : "ajena";
  if (r.esPlantilla) return "plantilla";
  return r.asignada ? "asignada" : "ajena";
}

export interface Carpeta {
  id: string;
  nombre: string;
  orden: number;
}

const porOrden = <T extends { orden: number; nombre: string }>(a: T, b: T) =>
  a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es");

export interface SeccionesMisRutinas {
  asignadas: ResumenRutina[];
  carpetas: { carpeta: Carpeta; rutinas: ResumenRutina[] }[];
  sueltas: ResumenRutina[];
  vacio: boolean;
}

/** "Mis rutinas" (D1): asignadas, carpetas en orden y rutinas sin carpeta. */
export function seccionesMisRutinas(
  rutinas: readonly ResumenRutina[],
  carpetas: readonly Carpeta[],
  usuarioId: string | null,
): SeccionesMisRutinas {
  const propias = rutinas.filter((r) => tipoDeRutina(r, usuarioId) === "propia").sort(porOrden);
  const asignadas = rutinas
    .filter((r) => tipoDeRutina(r, usuarioId) === "asignada")
    .sort((a, b) => (b.asignadaEn ?? "").localeCompare(a.asignadaEn ?? ""));
  const ids = new Set(carpetas.map((c) => c.id));
  return {
    asignadas,
    carpetas: [...carpetas].sort(porOrden).map((carpeta) => ({
      carpeta,
      rutinas: propias.filter((r) => r.carpetaId === carpeta.id),
    })),
    sueltas: propias.filter((r) => !r.carpetaId || !ids.has(r.carpetaId)),
    vacio: propias.length === 0 && asignadas.length === 0,
  };
}

export interface PlantillasPorOrigen {
  generales: ResumenRutina[];
  delGimnasio: ResumenRutina[];
  deEntrenadores: { autorId: string; autorNombre: string | null; rutinas: ResumenRutina[] }[];
}

/** Explorar (D9): plantillas por origen; las de entrenadores, agrupadas por autor. */
export function plantillasPorOrigen(rutinas: readonly ResumenRutina[]): PlantillasPorOrigen {
  const plantillas = rutinas.filter((r) => r.esPlantilla);
  const deEntrenadores: PlantillasPorOrigen["deEntrenadores"] = [];
  for (const r of plantillas.filter((x) => x.propietario === "entrenador" && x.autorId)) {
    const grupo = deEntrenadores.find((g) => g.autorId === r.autorId);
    if (grupo) grupo.rutinas.push(r);
    else deEntrenadores.push({ autorId: r.autorId!, autorNombre: r.autorNombre, rutinas: [r] });
  }
  deEntrenadores.sort((a, b) => (a.autorNombre ?? "").localeCompare(b.autorNombre ?? "", "es"));
  return {
    generales: plantillas.filter((r) => r.propietario === "plataforma"),
    delGimnasio: plantillas.filter((r) => r.propietario === "gimnasio"),
    deEntrenadores,
  };
}

// ---------------------------------------------------------------------------
// Detalle de una rutina
// ---------------------------------------------------------------------------

export interface InfoEjercicio {
  id: string;
  nombre: string;
  tipo: TipoEjercicio;
  musculoPrimario: Musculo;
  musculosSecundarios: Musculo[];
  mediaPath: string | null;
  borrado: boolean;
}

export interface EjercicioEnRutina {
  id: string;
  ejercicioId: string;
  orden: number;
  grupoSuperserie: number | null;
  seriesObjetivo: number | null;
  pesoObjetivoKg: number | null;
  repsObjetivo: number | null;
  repsMin: number | null;
  repsMax: number | null;
  duracionObjetivoS: number | null;
  distanciaObjetivoM: number | null;
  descansoS: number | null;
  notas: string | null;
  ejercicio: InfoEjercicio;
}

export interface DetalleRutina {
  id: string;
  propietario: PropietarioRutina;
  gimnasioId: string | null;
  usuarioId: string | null;
  carpetaId: string | null;
  nombre: string;
  notas: string | null;
  esPlantilla: boolean;
  origenRutinaId: string | null;
  origenPropietario: PropietarioRutina | null;
  ejercicios: EjercicioEnRutina[];
}

type Numerico = number | string | null;

export interface FilaEjercicioDeRutina {
  id: string;
  ejercicio_id: string;
  orden: number;
  grupo_superserie: number | null;
  series_objetivo: number | null;
  peso_objetivo_kg: Numerico;
  reps_objetivo: number | null;
  reps_min: number | null;
  reps_max: number | null;
  duracion_objetivo_s: number | null;
  distancia_objetivo_m: Numerico;
  descanso_s: number | null;
  notas: string | null;
  ejercicio: {
    id: string;
    nombre: string;
    tipo: TipoEjercicio;
    musculo_primario: Musculo;
    musculos_secundarios?: Musculo[] | null;
    media_path: string | null;
    borrado_en: string | null;
  } | null;
}

export interface FilaDetalle {
  id: string;
  propietario: PropietarioRutina;
  gimnasio_id: string | null;
  usuario_id: string | null;
  carpeta_id: string | null;
  nombre: string;
  notas: string | null;
  es_plantilla: boolean;
  origen_rutina_id: string | null;
  origen: { propietario: PropietarioRutina } | null;
  ejercicio_de_rutina: FilaEjercicioDeRutina[];
}

const aNumero = (v: Numerico): number | null => (v == null ? null : Number(v));

export function detalleDesdeFila(f: FilaDetalle): DetalleRutina {
  return {
    id: f.id,
    propietario: f.propietario,
    gimnasioId: f.gimnasio_id,
    usuarioId: f.usuario_id,
    carpetaId: f.carpeta_id,
    nombre: f.nombre,
    notas: f.notas,
    esPlantilla: f.es_plantilla,
    origenRutinaId: f.origen_rutina_id,
    origenPropietario: f.origen?.propietario ?? null,
    ejercicios: [...f.ejercicio_de_rutina]
      .sort((a, b) => a.orden - b.orden || a.id.localeCompare(b.id))
      .map((d) => ({
        id: d.id,
        ejercicioId: d.ejercicio_id,
        orden: d.orden,
        grupoSuperserie: d.grupo_superserie,
        seriesObjetivo: d.series_objetivo,
        pesoObjetivoKg: aNumero(d.peso_objetivo_kg),
        repsObjetivo: d.reps_objetivo,
        repsMin: d.reps_min,
        repsMax: d.reps_max,
        duracionObjetivoS: d.duracion_objetivo_s,
        distanciaObjetivoM: aNumero(d.distancia_objetivo_m),
        descansoS: d.descanso_s,
        notas: d.notas,
        ejercicio: {
          id: d.ejercicio?.id ?? d.ejercicio_id,
          nombre: d.ejercicio?.nombre ?? "",
          tipo: d.ejercicio?.tipo ?? "peso_reps",
          musculoPrimario: d.ejercicio?.musculo_primario ?? "cuerpo_completo",
          musculosSecundarios: d.ejercicio?.musculos_secundarios ?? [],
          mediaPath: d.ejercicio?.media_path ?? null,
          borrado: !d.ejercicio || d.ejercicio.borrado_en != null,
        },
      })),
  };
}

/** "Copiada de una plantilla general", según de dónde salió la copia. */
export function origenDeLaCopia(propietario: PropietarioRutina | null): string {
  return t(`rutinas.origen.${propietario ?? "desconocido"}`);
}

// ---------------------------------------------------------------------------
// Errores
// ---------------------------------------------------------------------------

export const CODIGOS_ERROR_RUTINA = [
  "RUTINA_INEXISTENTE",
  "EJERCICIO_NO_PERMITIDO",
  "DEMASIADOS_EJERCICIOS",
  "DATOS_INVALIDOS",
  "CADENA_SUSPENDIDA",
  "SIN_PERMISO",
  "SIN_CONEXION",
  "DESCONOCIDO",
] as const;
export type CodigoErrorRutina = (typeof CODIGOS_ERROR_RUTINA)[number];

export class ErrorRutina extends Error {
  constructor(readonly codigo: CodigoErrorRutina) {
    super(codigo);
    this.name = "ErrorRutina";
  }
}

const RED = /network request failed|failed to fetch|networkerror|load failed|fetch failed/i;
const DE_LA_BASE: readonly CodigoErrorRutina[] = [
  "RUTINA_INEXISTENTE",
  "EJERCICIO_NO_PERMITIDO",
  "DEMASIADOS_EJERCICIOS",
  "DATOS_INVALIDOS",
  "CADENA_SUSPENDIDA",
  "SIN_PERMISO",
];

export function codigoDeErrorRutina(error: unknown): CodigoErrorRutina {
  if (error instanceof ErrorRutina) return error.codigo;
  if (typeof error !== "object" || error === null) return "DESCONOCIDO";
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  const message = "message" in error && typeof error.message === "string" ? error.message : "";
  const propio = DE_LA_BASE.find((c) => c === message);
  if (propio) return propio;
  if (code === "23514" || code === "22023" || code === "23502") return "DATOS_INVALIDOS";
  if (code === "42501") return "SIN_PERMISO";
  if (RED.test(message)) return "SIN_CONEXION";
  return "DESCONOCIDO";
}

const fallar = (error: unknown): never => {
  throw new ErrorRutina(codigoDeErrorRutina(error));
};

// ---------------------------------------------------------------------------
// Acceso a Supabase
// ---------------------------------------------------------------------------

const COLUMNAS_DETALLE = `id, propietario, gimnasio_id, usuario_id, carpeta_id, nombre, notas, es_plantilla, origen_rutina_id,
  origen:origen_rutina_id(propietario),
  ejercicio_de_rutina(id, ejercicio_id, orden, grupo_superserie, series_objetivo, peso_objetivo_kg, reps_objetivo, reps_min,
    reps_max, duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas,
    ejercicio(id, nombre, tipo, musculo_primario, musculos_secundarios, media_path, borrado_en))`;

export async function listarRutinas(gimnasioId: string): Promise<ResumenRutina[]> {
  const { data, error } = await supabase.rpc("rutinas_de_la_app", { p_gimnasio: gimnasioId });
  if (error) fallar(error);
  return ((data ?? []) as FilaResumen[]).map(resumenDesdeFila);
}

export async function listarCarpetas(gimnasioId: string, usuarioId: string): Promise<Carpeta[]> {
  const { data, error } = await supabase
    .from("carpeta_rutina")
    .select("id, nombre, orden")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId);
  if (error) fallar(error);
  return data ?? [];
}

export async function obtenerRutina(id: string): Promise<DetalleRutina> {
  const { data, error } = await supabase
    .from("rutina")
    .select(COLUMNAS_DETALLE)
    .eq("id", id)
    .is("borrado_en", null)
    .maybeSingle();
  if (error) fallar(error);
  if (!data) throw new ErrorRutina("RUTINA_INEXISTENTE");
  return detalleDesdeFila(data as unknown as FilaDetalle);
}

/** Detalle de varias rutinas en una sola consulta (C-15 D12: refresco de la caché sin conexión). */
export async function obtenerRutinas(ids: readonly string[]): Promise<DetalleRutina[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from("rutina")
    .select(COLUMNAS_DETALLE)
    .in("id", [...ids])
    .is("borrado_en", null);
  if (error) fallar(error);
  return ((data ?? []) as unknown as FilaDetalle[]).map(detalleDesdeFila);
}

/** Guarda nombre, notas y la lista completa de ejercicios en un solo paso (D4). */
export async function guardarRutina(gimnasioId: string, rutinaId: string | null, rutina: Rutina): Promise<string> {
  const { data, error } = await supabase.rpc("guardar_rutina", {
    // La RPC acepta null para crear una rutina nueva; los tipos generados no lo reflejan.
    p_rutina: rutinaId as string,
    p_gimnasio: gimnasioId,
    p_nombre: rutina.nombre,
    p_notas: rutina.notas as string,
    p_ejercicios: ejerciciosParaGuardar(rutina.ejercicios),
  });
  if (error) fallar(error);
  return data as string;
}

export async function copiarRutina(id: string, gimnasioId: string): Promise<string> {
  const { data, error } = await supabase.rpc("copiar_rutina", { p_rutina: id, p_gimnasio: gimnasioId });
  if (error) fallar(error);
  return data as string;
}

/** Borrado lógico. */
export async function borrarRutina(id: string): Promise<void> {
  const { error } = await supabase.from("rutina").update({ borrado_en: new Date().toISOString() }).eq("id", id);
  if (error) fallar(error);
}

export async function moverACarpeta(id: string, carpetaId: string | null): Promise<void> {
  const { error } = await supabase.from("rutina").update({ carpeta_id: carpetaId }).eq("id", id);
  if (error) fallar(error);
}

export async function crearCarpeta(gimnasioId: string, usuarioId: string, nombre: string, orden: number): Promise<string> {
  const { data, error } = await supabase
    .from("carpeta_rutina")
    .insert({ gimnasio_id: gimnasioId, usuario_id: usuarioId, nombre: nombre.trim(), orden })
    .select("id")
    .single();
  if (error) fallar(error);
  return data!.id;
}

export async function renombrarCarpeta(id: string, nombre: string): Promise<void> {
  const { error } = await supabase.from("carpeta_rutina").update({ nombre: nombre.trim() }).eq("id", id);
  if (error) fallar(error);
}

export async function borrarCarpeta(id: string): Promise<void> {
  const { error } = await supabase.from("carpeta_rutina").delete().eq("id", id);
  if (error) fallar(error);
}
