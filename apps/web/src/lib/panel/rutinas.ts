import {
  ejerciciosParaGuardar,
  MAX_NOMBRE_RUTINA,
  resumenDeEjercicios,
  rutinaSchema,
  type EjercicioDeRutinaEntrada,
  type Equipamiento,
  type Musculo,
  type TipoEjercicio,
  type UnidadPeso,
} from "@app/shared";
import { z } from "zod";
import { error, validar, type Supabase } from "@/lib/invitaciones/nucleo";
import { nombreVisible, tipoDeRutina, type PestanaDeRutinas, type PropietarioRutina, type TipoDeRutina } from "./rutinas-acciones";

export * from "./rutinas-acciones";

/**
 * Sección Rutinas del panel (C-39, design D1–D3). Las escrituras y las lecturas con nombres pasan por
 * las RPC de `20261227120000_panel_rutinas.sql`; la base valida permisos, ejercicios y el tope de 50.
 * Pesos en kg (regla dura 7): la unidad de la persona es solo de presentación, en la interfaz.
 */

const UUID = z.uuid();

/** Los tipos que el panel crea o edita (las generales las gestiona la plataforma). */
export const TIPOS_EDITABLES = ["plantilla_gimnasio", "plantilla_entrenador", "para_asignar"] as const;
export type TipoEditable = (typeof TIPOS_EDITABLES)[number];
export const tipoEditableSchema = z.enum(TIPOS_EDITABLES);

/** Error de PostgREST de una RPC → `ErrorDeAccion` con el detalle (p. ej. el socio que no se pudo asignar). */
function traducir(e: { code?: string; message?: string; details?: string | null } | null): never {
  if (e?.code === "42501") throw error("SIN_PERMISO");
  // Check de la tabla (p. ej. un rango invertido que no pasó por Zod).
  if (e?.code === "23514") throw error("EJERCICIOS_INVALIDOS");
  // El mismo código lo usan las máquinas (hasta 20): el de rutinas tiene su propio mensaje (hasta 50).
  if (e?.message === "DEMASIADOS_EJERCICIOS") throw error("DEMASIADOS_EJERCICIOS_RUTINA");
  if (e?.message && /^[A-Z][A-Z_]+$/.test(e.message)) throw error(e.message, e.details ?? undefined);
  throw e ?? error("DESCONOCIDO");
}

// Listado ---------------------------------------------------------------------------

export interface RutinaDelPanel {
  id: string;
  tipo: TipoDeRutina;
  propietario: PropietarioRutina;
  esPlantilla: boolean;
  usuarioId: string | null;
  nombre: string;
  notas: string | null;
  origenNombre: string | null;
  cantidad: number;
  resumen: string;
  autor: string | null;
  asignadas: number;
  actualizadoEn: string;
}

export async function listarRutinas(supabase: Supabase, gimnasioId: string): Promise<RutinaDelPanel[]> {
  const r = await supabase.rpc("rutinas_del_panel", { p_gimnasio: UUID.parse(gimnasioId) });
  if (r.error) traducir(r.error);
  return r.data.flatMap((f) => {
    const tipo = tipoDeRutina({ propietario: f.propietario, esPlantilla: f.es_plantilla, usuarioId: f.usuario_id });
    if (!tipo) return [];
    return [
      {
        id: f.id,
        tipo,
        propietario: f.propietario,
        esPlantilla: f.es_plantilla,
        usuarioId: f.usuario_id,
        nombre: f.nombre,
        notas: f.notas,
        origenNombre: f.origen_nombre,
        cantidad: f.cantidad,
        resumen: resumenDeEjercicios(f.primeros, f.cantidad),
        autor: f.autor,
        asignadas: f.asignadas,
        actualizadoEn: f.actualizado_en,
      },
    ];
  });
}

/** Las rutinas de cada pestaña (design D5). `uid`: quien mira. */
export function rutinasDePestana(rutinas: readonly RutinaDelPanel[], pestana: PestanaDeRutinas, uid: string): RutinaDelPanel[] {
  switch (pestana) {
    case "mias":
      return rutinas.filter((r) => r.propietario === "entrenador" && r.usuarioId === uid);
    case "gimnasio":
      return rutinas.filter((r) => r.tipo === "plantilla_gimnasio");
    case "generales":
      return rutinas.filter((r) => r.tipo === "general");
    case "otros":
      return rutinas.filter((r) => r.tipo === "plantilla_entrenador" && r.usuarioId !== uid);
    default:
      return [];
  }
}

// Detalle ----------------------------------------------------------------------------

export interface EjercicioDelDetalle {
  ejercicioId: string;
  nombre: string;
  equipamiento: Equipamiento;
  musculoPrimario: Musculo;
  tipoEjercicio: TipoEjercicio;
  borrado: boolean;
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
}

export interface DetalleDeRutina {
  id: string;
  tipo: TipoDeRutina;
  propietario: PropietarioRutina;
  esPlantilla: boolean;
  usuarioId: string | null;
  nombre: string;
  notas: string | null;
  origenNombre: string | null;
  ejercicios: EjercicioDelDetalle[];
}

/**
 * Una rutina que el panel puede mostrar: general, del gimnasio de la cadena o de un entrenador de la
 * cadena. Las rutinas para asignar solo para su entrenador (`uid`); las de socios, nunca.
 */
export async function obtenerRutina(supabase: Supabase, gimnasioId: string, id: string, uid: string): Promise<DetalleDeRutina | null> {
  if (!UUID.safeParse(id).success) return null;
  const r = await supabase
    .from("rutina")
    .select(
      "id, propietario, es_plantilla, usuario_id, gimnasio_id, nombre, notas, origen:origen_rutina_id(nombre), " +
        "ejercicio_de_rutina(orden, ejercicio_id, grupo_superserie, series_objetivo, peso_objetivo_kg, reps_objetivo, reps_min, reps_max, " +
        "duracion_objetivo_s, distancia_objetivo_m, descanso_s, notas, ejercicio(nombre, equipamiento, musculo_primario, tipo, borrado_en))",
    )
    .eq("id", id)
    .is("borrado_en", null)
    .maybeSingle();
  if (r.error) throw r.error;
  const f = r.data as unknown as FilaDetalle | null;
  if (!f) return null;
  if (f.propietario !== "plataforma" && f.gimnasio_id !== gimnasioId) return null;
  const tipo = tipoDeRutina({ propietario: f.propietario, esPlantilla: f.es_plantilla, usuarioId: f.usuario_id });
  if (!tipo || (tipo === "para_asignar" && f.usuario_id !== uid)) return null;
  return {
    id: f.id,
    tipo,
    propietario: f.propietario,
    esPlantilla: f.es_plantilla,
    usuarioId: f.usuario_id,
    nombre: f.nombre,
    notas: f.notas,
    origenNombre: f.origen?.nombre ?? null,
    ejercicios: [...f.ejercicio_de_rutina]
      .sort((a, b) => a.orden - b.orden)
      .map((e) => ({
        ejercicioId: e.ejercicio_id,
        nombre: e.ejercicio.nombre,
        equipamiento: e.ejercicio.equipamiento,
        musculoPrimario: e.ejercicio.musculo_primario,
        tipoEjercicio: e.ejercicio.tipo,
        borrado: e.ejercicio.borrado_en !== null,
        grupoSuperserie: e.grupo_superserie,
        seriesObjetivo: e.series_objetivo,
        pesoObjetivoKg: e.peso_objetivo_kg,
        repsObjetivo: e.reps_objetivo,
        repsMin: e.reps_min,
        repsMax: e.reps_max,
        duracionObjetivoS: e.duracion_objetivo_s,
        distanciaObjetivoM: e.distancia_objetivo_m,
        descansoS: e.descanso_s,
        notas: e.notas,
      })),
  };
}

/** Forma de la consulta anidada de `obtenerRutina` (PostgREST no infiere el alias del embed). */
interface FilaDetalle {
  id: string;
  propietario: PropietarioRutina;
  es_plantilla: boolean;
  usuario_id: string | null;
  gimnasio_id: string | null;
  nombre: string;
  notas: string | null;
  origen: { nombre: string } | null;
  ejercicio_de_rutina: {
    orden: number;
    ejercicio_id: string;
    grupo_superserie: number | null;
    series_objetivo: number | null;
    peso_objetivo_kg: number | null;
    reps_objetivo: number | null;
    reps_min: number | null;
    reps_max: number | null;
    duracion_objetivo_s: number | null;
    distancia_objetivo_m: number | null;
    descanso_s: number | null;
    notas: string | null;
    ejercicio: { nombre: string; equipamiento: Equipamiento; musculo_primario: Musculo; tipo: TipoEjercicio; borrado_en: string | null };
  }[];
}

// Escrituras --------------------------------------------------------------------------

/**
 * Lo que llega del editor, sin validar: lo valida `rutinaSchema` de `@app/shared` (el mismo que la app).
 * `ejercicios` es `unknown` porque viene como JSON del formulario.
 */
export interface DatosDeRutina {
  nombre: string;
  notas: string;
  ejercicios: readonly EjercicioDeRutinaEntrada[] | unknown;
}

const codigosDeRutina = { nombre: "NOMBRE_RUTINA_INVALIDO", notas: "NOTAS_DEMASIADO_LARGAS", ejercicios: "EJERCICIOS_INVALIDOS" };

/** Crea (`id` null) o edita una rutina del panel con todos sus ejercicios, en un solo paso. Devuelve el id. */
export async function guardarRutina(
  supabase: Supabase,
  gimnasioId: string,
  id: string | null,
  tipo: TipoEditable,
  datos: DatosDeRutina,
): Promise<string> {
  const d = validar(rutinaSchema, datos, codigosDeRutina);
  const r = await supabase.rpc("guardar_rutina_panel", {
    // La RPC acepta null para crear una rutina nueva; los tipos generados no lo reflejan (como en C-13).
    p_rutina: (id === null ? null : UUID.parse(id)) as string,
    p_gimnasio: UUID.parse(gimnasioId),
    p_tipo: tipoEditableSchema.parse(tipo),
    p_nombre: d.nombre,
    p_notas: d.notas ?? "",
    p_ejercicios: ejerciciosParaGuardar(d.ejercicios),
  });
  if (r.error) traducir(r.error);
  return r.data;
}

/** "Copia de …" recortado al máximo de la base. */
export const nombreDeCopia = (nombre: string, prefijo: string) => `${prefijo}${nombre}`.slice(0, MAX_NOMBRE_RUTINA).trim();

/** Crea una rutina del tipo pedido, de quien duplica, con los ejercicios de una que ve (design D8). */
export async function duplicarRutina(supabase: Supabase, gimnasioId: string, id: string, tipo: TipoEditable, nombre: string): Promise<string> {
  const fuente = await supabase.auth.getUser();
  const original = await obtenerRutina(supabase, gimnasioId, id, fuente.data.user?.id ?? "");
  if (!original) throw error("RUTINA_INEXISTENTE");
  return guardarRutina(supabase, gimnasioId, null, tipo, {
    nombre,
    notas: original.notas ?? "",
    // Los ejercicios borrados no se copian (como `copiar_rutina`, D8 de C-12).
    ejercicios: original.ejercicios
      .filter((e) => !e.borrado)
      .map((e) => ({
        ejercicioId: e.ejercicioId,
        grupoSuperserie: e.grupoSuperserie,
        seriesObjetivo: e.seriesObjetivo,
        pesoObjetivoKg: e.pesoObjetivoKg,
        repsObjetivo: e.repsObjetivo,
        repsMin: e.repsMin,
        repsMax: e.repsMax,
        duracionObjetivoS: e.duracionObjetivoS,
        distanciaObjetivoM: e.distanciaObjetivoM,
        descansoS: e.descansoS,
        notas: e.notas,
      })),
  });
}

export async function borrarRutina(supabase: Supabase, id: string): Promise<void> {
  const r = await supabase.rpc("borrar_rutina_panel", { p_rutina: UUID.parse(id) });
  if (r.error) traducir(r.error);
}

// Asignaciones ------------------------------------------------------------------------

export const MAX_SOCIOS_POR_ASIGNACION = 50;

/** Asigna a varios socios, todo o nada (D1). Si falla por un socio, el error lleva su id en `detalle`. */
export async function asignarRutina(
  supabase: Supabase,
  gimnasioId: string,
  rutinaId: string,
  socios: readonly string[],
): Promise<{ socioId: string; rutinaId: string; asignacionId: string }[]> {
  const ids = validar(z.array(z.uuid()).min(1).max(MAX_SOCIOS_POR_ASIGNACION), [...new Set(socios)], {});
  const r = await supabase.rpc("asignar_rutina", { p_rutina: UUID.parse(rutinaId), p_gimnasio: UUID.parse(gimnasioId), p_socios: ids });
  if (r.error) traducir(r.error);
  return r.data.map((a) => ({ socioId: a.socio_id, rutinaId: a.rutina_id, asignacionId: a.asignacion_id }));
}

export interface AsignacionPropia {
  asignacionId: string;
  rutinaId: string;
  rutinaNombre: string;
  socioId: string;
  socioNombre: string | null;
  activa: boolean;
  asignadaEn: string;
  desactivadaEn: string | null;
}

export async function misAsignaciones(supabase: Supabase, gimnasioId: string): Promise<AsignacionPropia[]> {
  const r = await supabase.rpc("mis_asignaciones", { p_gimnasio: UUID.parse(gimnasioId) });
  if (r.error) traducir(r.error);
  return r.data.map((a) => ({
    asignacionId: a.asignacion_id,
    rutinaId: a.rutina_id,
    rutinaNombre: a.rutina_nombre,
    socioId: a.socio_id,
    socioNombre: a.socio_nombre,
    activa: a.activa,
    asignadaEn: a.asignada_en,
    desactivadaEn: a.desactivada_en,
  }));
}

/** Desactivar: la política de C-12 deja solo al entrenador dueño; no se reactiva. */
export async function desactivarAsignacion(supabase: Supabase, id: string): Promise<void> {
  if (!UUID.safeParse(id).success) throw error("ASIGNACION_INEXISTENTE");
  const r = await supabase.from("asignacion_rutina").update({ activa: false }).eq("id", id).eq("activa", true).select("id");
  if (r.error) traducir(r.error);
  if (r.data.length === 0) throw error("ASIGNACION_INEXISTENTE");
}

export interface AsignacionDeLaCadena {
  asignacionId: string;
  rutinaId: string;
  rutinaNombre: string;
  entrenadorId: string;
  entrenadorNombre: string | null;
  socioId: string;
  socioNombre: string | null;
  sedes: { id: string; nombre: string }[];
  asignadaEn: string;
}

const sedesSchema = z.array(z.object({ id: z.string(), nombre: z.string() }));

export async function asignacionesDeLaCadena(
  supabase: Supabase,
  gimnasioId: string,
  filtros: { entrenadorId?: string | null; sedeId?: string | null },
): Promise<AsignacionDeLaCadena[]> {
  const r = await supabase.rpc("asignaciones_de_mi_alcance", {
    p_gimnasio: UUID.parse(gimnasioId),
    ...(filtros.entrenadorId ? { p_entrenador: UUID.parse(filtros.entrenadorId) } : {}),
    ...(filtros.sedeId ? { p_sede: UUID.parse(filtros.sedeId) } : {}),
  });
  if (r.error) traducir(r.error);
  return r.data.map((a) => ({
    asignacionId: a.asignacion_id,
    rutinaId: a.rutina_id,
    rutinaNombre: a.rutina_nombre,
    entrenadorId: a.entrenador_id,
    entrenadorNombre: a.entrenador_nombre,
    socioId: a.socio_id,
    socioNombre: a.socio_nombre,
    sedes: sedesSchema.catch([]).parse(a.sedes),
    asignadaEn: a.asignada_en,
  }));
}

/** Para la sección: si la URL pide una rutina, que sea un id válido. */
export const idDeRutina = (v: string | undefined) => (v && UUID.safeParse(v).success ? v : null);


// Lecturas de las pantallas ----------------------------------------------------------

export interface SocioParaAsignar {
  id: string;
  /** "Santiago Pérez", para la lista. */
  nombre: string;
  /** "Santiago P.", el sufijo que va a poner la base en la copia (D2). */
  visible: string;
  sedes: string[];
}

/** Los socios que le comparten su progreso al entrenador en sus sedes (`privado.es_entrenador_de`). */
export async function sociosParaAsignar(supabase: Supabase, gimnasioId: string): Promise<SocioParaAsignar[]> {
  const r = await supabase.rpc("socios_visibles_entrenador", { p_gimnasio: UUID.parse(gimnasioId) });
  if (r.error) traducir(r.error);
  return r.data
    .map((x) => {
      const visible = nombreVisible(x.nombre, x.apellido);
      const completo = [x.nombre?.trim(), x.apellido?.trim()].filter(Boolean).join(" ");
      return { id: x.usuario_id, nombre: completo || visible || "", visible: visible ?? "", sedes: x.sedes };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR"));
}

/** Unidad de peso de quien edita en esta cadena (regla dura 7: se guarda siempre en kg). */
export async function unidadDePeso(supabase: Supabase, gimnasioId: string, uid: string): Promise<UnidadPeso> {
  const r = await supabase.from("perfil_cadena").select("unidad_peso").eq("usuario_id", uid).eq("gimnasio_id", gimnasioId).maybeSingle();
  if (r.error) throw r.error;
  return r.data?.unidad_peso ?? "kg";
}

export interface EjercicioParaRutina {
  id: string;
  nombre: string;
  equipamiento: Equipamiento;
  musculoPrimario: Musculo;
  tipo: TipoEjercicio;
  ambito: "global" | "gimnasio";
}

/** Ejercicios generales y del gimnasio (los personales no van en rutinas del panel), sin acentos. */
export async function buscarEjerciciosParaRutina(
  supabase: Supabase,
  gimnasioId: string,
  texto: string,
  equipamiento: Equipamiento | null,
): Promise<EjercicioParaRutina[]> {
  const busqueda = texto.trim().slice(0, 100);
  if (busqueda.length < 2 && !equipamiento) return [];
  const r = await supabase.rpc("buscar_ejercicios", {
    p_gimnasio: UUID.parse(gimnasioId),
    p_limite: 40,
    ...(busqueda.length >= 2 ? { p_texto: busqueda } : {}),
    ...(equipamiento ? { p_equipamientos: [equipamiento] } : {}),
  });
  if (r.error) traducir(r.error);
  return r.data.flatMap((e) =>
    e.ambito === "personal" || e.borrado_en !== null
      ? []
      : [{ id: e.id, nombre: e.nombre, equipamiento: e.equipamiento, musculoPrimario: e.musculo_primario, tipo: e.tipo, ambito: e.ambito }],
  );
}
