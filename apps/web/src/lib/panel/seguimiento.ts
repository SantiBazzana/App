import {
  comentarioEdicionSchema,
  comentarioNuevoSchema,
  comentariosDeEntrenamientoDesdeServidor,
  ejerciciosVisiblesDesdeServidor,
  entrenamientosVisiblesDesdeServidor,
  equipamientoSchema,
  metricasPorSemana,
  musculoSchema,
  progresoDeEjercicio,
  resumenSocioDesdeServidor,
  sesionesVisiblesDesdeServidor,
  sociosVisiblesDesdeServidor,
  tipoEjercicioSchema,
  tipoSerieSchema,
  type ComentarioDeEntrenamiento,
  type ComentarioEdicion,
  type ComentarioNuevo,
  type EjercicioVisible,
  type EntrenamientoVisible,
  type MetricasDeSemana,
  type ProgresoDeEjercicio,
  type ResumenSocio,
} from "@app/shared";
import { z } from "zod";
import { error, quizas, sinError, validar, type Supabase } from "@/lib/invitaciones/nucleo";
import { nombreCompleto } from "./socios";

/**
 * Seguimiento del entrenador en el panel (C-40, design D1 a D3 y D7). Lee solo por RPC `security
 * invoker` y por la RLS de C-14 corregida en C-40: si la base no devuelve filas, no hay ficha. Nunca
 * pide la foto del entrenamiento, récords personales, medidas ni nutrición.
 */

export const ZONA_POR_DEFECTO = "America/Argentina/Buenos_Aires";
export const SEMANAS_DE_ACTIVIDAD = 12;
export const ENTRENAMIENTOS_POR_PAGINA = 20;
const DIA_MS = 86_400_000;
const UUID = z.uuid();
export const esUuid = (v: string | undefined | null): v is string => !!v && UUID.safeParse(v).success;

// -----------------------------------------------------------------------------
// Ficha
// -----------------------------------------------------------------------------

export interface FichaDelSocio {
  usuarioId: string;
  nombre: string;
  /** Primer nombre, para los textos ("Martina marcó…"). */
  nombreCorto: string;
  iniciales: string;
  sedes: string[];
  ultimoEntrenamiento: string | null;
  resumen: ResumenSocio;
  semanas: MetricasDeSemana[];
  zonaHoraria: string;
}

export function iniciales(nombre: string): string {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("es") ?? "")
    .join("");
}

export async function zonaDeLaCadena(supabase: Supabase, gimnasioId: string): Promise<string> {
  const r = await supabase.from("gimnasio").select("zona_horaria").eq("id", gimnasioId).maybeSingle();
  if (r.error) throw r.error;
  return r.data?.zona_horaria ?? ZONA_POR_DEFECTO;
}

/** null si quien pide no es entrenador de ese socio (no comparte, otra sede, otro rol o de baja). */
export async function fichaDelSocio(supabase: Supabase, gimnasioId: string, socioId: string, ahora: Date): Promise<FichaDelSocio | null> {
  if (!esUuid(socioId)) return null;
  const socio = sociosVisiblesDesdeServidor(sinError(await supabase.rpc("socios_visibles_entrenador", { p_gimnasio: gimnasioId }))).find(
    (s) => s.usuarioId === socioId,
  );
  if (!socio) return null;
  const desde = new Date(ahora.getTime() - (SEMANAS_DE_ACTIVIDAD * 7 + 7) * DIA_MS);
  const [resumenCrudo, sedes, zonaHoraria] = await Promise.all([
    supabase.rpc("resumen_socio_entrenador", { p_gimnasio: gimnasioId, p_socio: socioId, p_desde: desde.toISOString() }),
    socio.sedes.length ? supabase.from("sede").select("nombre").in("id", socio.sedes).order("nombre") : Promise.resolve({ data: [], error: null }),
    zonaDeLaCadena(supabase, gimnasioId),
  ]);
  const resumen = resumenSocioDesdeServidor(sinError(resumenCrudo));
  const nombre = nombreCompleto(socio.nombre, socio.apellido, "—");
  return {
    usuarioId: socio.usuarioId,
    nombre,
    nombreCorto: socio.nombre?.trim().split(/\s+/)[0] || nombre,
    iniciales: iniciales(nombre),
    sedes: (sinError(sedes) ?? []).map((s) => s.nombre),
    ultimoEntrenamiento: socio.ultimoEntrenamiento,
    resumen,
    semanas: metricasPorSemana(
      resumen.recientes.map((r) => ({ inicio: r.inicio, duracionS: 0, volumenKg: r.volumenKg, reps: 0 })),
      ahora,
      zonaHoraria,
      SEMANAS_DE_ACTIVIDAD,
    ),
    zonaHoraria,
  };
}

/** Indicadores de la pestaña Actividad (mockup 2). */
export function indicadoresDeActividad(ficha: Pick<FichaDelSocio, "semanas" | "resumen">) {
  const actual = ficha.semanas.at(-1);
  const total = ficha.semanas.reduce((n, s) => n + s.entrenamientos, 0);
  return {
    estaSemana: actual?.entrenamientos ?? 0,
    promedioSemanal: ficha.semanas.length ? total / ficha.semanas.length : 0,
    volumenEstaSemana: actual?.volumenKg ?? 0,
    totalVisibles: ficha.resumen.totalVisibles,
  };
}

// -----------------------------------------------------------------------------
// Entrenamientos de la ficha (paginado por cursor)
// -----------------------------------------------------------------------------

export interface Cursor {
  inicio: string;
  id: string;
}

/** `?antes=<inicio>_<id>`; lo que no se entiende es la primera página. */
export function leerCursor(v: string | undefined): Cursor | null {
  if (!v) return null;
  const i = v.lastIndexOf("_");
  const inicio = v.slice(0, i);
  const id = v.slice(i + 1);
  return i > 0 && esUuid(id) && !Number.isNaN(Date.parse(inicio)) ? { inicio, id } : null;
}
export const escribirCursor = (c: Cursor) => `${c.inicio}_${c.id}`;

export async function entrenamientosDeLaFicha(
  supabase: Supabase,
  gimnasioId: string,
  socioId: string,
  cursor: Cursor | null,
  porPagina = ENTRENAMIENTOS_POR_PAGINA,
): Promise<{ filas: EntrenamientoVisible[]; siguiente: Cursor | null }> {
  // Se pide uno de más para saber si hay otra página.
  const filas = entrenamientosVisiblesDesdeServidor(
    sinError(
      await supabase.rpc("entrenamientos_visibles_de_socio", {
        p_gimnasio: gimnasioId,
        p_socio: socioId,
        p_antes_inicio: cursor?.inicio,
        p_antes_id: cursor?.id,
        p_limite: porPagina + 1,
      }),
    ),
  );
  const pagina = filas.slice(0, porPagina);
  const ultima = pagina.at(-1);
  return { filas: pagina, siguiente: filas.length > porPagina && ultima ? { inicio: ultima.inicio, id: ultima.id } : null };
}

// -----------------------------------------------------------------------------
// Progreso por ejercicio (design D3)
// -----------------------------------------------------------------------------

export const PERIODOS = { "1m": 30, "3m": 91, "1a": 365 } as const;
export type Periodo = keyof typeof PERIODOS;
export const leerPeriodo = (v: string | undefined): Periodo => (v && v in PERIODOS ? (v as Periodo) : "3m");

export async function progresoEnLaFicha(
  supabase: Supabase,
  gimnasioId: string,
  socioId: string,
  ejercicioId: string | null,
  desde: Date,
): Promise<{ ejercicios: EjercicioVisible[]; elegido: EjercicioVisible | null; progreso: ProgresoDeEjercicio }> {
  const ejercicios = ejerciciosVisiblesDesdeServidor(
    sinError(await supabase.rpc("ejercicios_visibles_de_socio", { p_gimnasio: gimnasioId, p_socio: socioId })),
  );
  const elegido = ejercicios.find((e) => e.ejercicioId === ejercicioId) ?? ejercicios[0] ?? null;
  if (!elegido) return { ejercicios, elegido, progreso: { puntos: [], mejorPeso: null, mejor1RM: null } };
  const sesiones = sesionesVisiblesDesdeServidor(
    sinError(await supabase.rpc("series_visibles_de_ejercicio", { p_gimnasio: gimnasioId, p_socio: socioId, p_ejercicio: elegido.ejercicioId })),
  ).filter((s) => Date.parse(s.inicio) >= desde.getTime());
  return { ejercicios, elegido, progreso: progresoDeEjercicio(elegido.tipo, sesiones) };
}

// -----------------------------------------------------------------------------
// Detalle de un entrenamiento (design D2): consultas directas sobre la RLS, sin foto
// -----------------------------------------------------------------------------

const numeroONulo = z.coerce.number().nullable();
const detalleSchema = z.object({
  id: z.string(),
  usuario_id: z.string(),
  gimnasio_id: z.string(),
  titulo: z.string(),
  notas: z.string().nullable(),
  inicio: z.string(),
  fin: z.string().nullable(),
  duracion_s: numeroONulo,
  volumen_kg: z.coerce.number(),
  series_total: z.coerce.number(),
  peso_corporal_kg: numeroONulo,
  sede: z.object({ nombre: z.string() }).nullable(),
  ejercicios: z.array(
    z.object({
      id: z.string(),
      orden: z.number(),
      grupo_superserie: z.number().nullable(),
      nota: z.string().nullable(),
      ejercicio: z
        .object({ nombre: z.string(), tipo: tipoEjercicioSchema, musculo_primario: musculoSchema, equipamiento: equipamientoSchema })
        .nullable(),
      series: z.array(
        z.object({
          numero: z.number(),
          tipo_serie: tipoSerieSchema,
          peso_kg: numeroONulo,
          reps: z.number().nullable(),
          duracion_s: z.number().nullable(),
          distancia_m: numeroONulo,
          rpe: numeroONulo,
          completada: z.boolean(),
          borrada_en: z.string().nullable(),
        }),
      ),
    }),
  ),
});

export interface SerieDelDetalle {
  numero: number;
  tipoSerie: z.infer<typeof tipoSerieSchema>;
  pesoKg: number | null;
  reps: number | null;
  duracionS: number | null;
  distanciaM: number | null;
  rpe: number | null;
  completada: boolean;
}

export interface EjercicioDelDetalle {
  id: string;
  nombre: string;
  tipo: z.infer<typeof tipoEjercicioSchema>;
  musculo: z.infer<typeof musculoSchema>;
  equipamiento: z.infer<typeof equipamientoSchema>;
  grupoSuperserie: number | null;
  nota: string | null;
  series: SerieDelDetalle[];
}

export interface DetalleDeEntrenamiento {
  id: string;
  usuarioId: string;
  gimnasioId: string;
  titulo: string;
  notas: string | null;
  inicio: string;
  duracionS: number | null;
  volumenKg: number;
  seriesTotal: number;
  pesoCorporalKg: number | null;
  sede: string | null;
  ejercicios: EjercicioDelDetalle[];
}

/** null si no existe o si quien pide ya no puede verlo (oculto, borrado, sin consentimiento…). */
export async function detalleDeEntrenamiento(supabase: Supabase, id: string): Promise<DetalleDeEntrenamiento | null> {
  if (!esUuid(id)) return null;
  const fila = quizas(
    await supabase
      .from("entrenamiento")
      .select(
        "id, usuario_id, gimnasio_id, titulo, notas, inicio, fin, duracion_s, volumen_kg, series_total, peso_corporal_kg, sede(nombre), " +
          "ejercicios:ejercicio_de_entrenamiento(id, orden, grupo_superserie, nota, ejercicio(nombre, tipo, musculo_primario, equipamiento), " +
          "series:serie_registrada(numero, tipo_serie, peso_kg, reps, duracion_s, distancia_m, rpe, completada, borrada_en))",
      )
      .eq("id", id)
      .maybeSingle(),
  );
  if (!fila) return null;
  const d = detalleSchema.parse(fila);
  return {
    id: d.id,
    usuarioId: d.usuario_id,
    gimnasioId: d.gimnasio_id,
    titulo: d.titulo,
    notas: d.notas,
    inicio: d.inicio,
    duracionS: d.duracion_s,
    volumenKg: d.volumen_kg,
    seriesTotal: d.series_total,
    pesoCorporalKg: d.peso_corporal_kg,
    sede: d.sede?.nombre ?? null,
    ejercicios: [...d.ejercicios]
      .sort((a, b) => a.orden - b.orden)
      .filter((e) => e.ejercicio)
      .map((e) => ({
        id: e.id,
        nombre: e.ejercicio?.nombre ?? "",
        tipo: e.ejercicio?.tipo ?? "peso_reps",
        musculo: e.ejercicio?.musculo_primario ?? "cuerpo_completo",
        equipamiento: e.ejercicio?.equipamiento ?? "ninguno",
        grupoSuperserie: e.grupo_superserie,
        nota: e.nota,
        series: e.series
          .filter((s) => !s.borrada_en && s.completada)
          .sort((a, b) => a.numero - b.numero)
          .map((s) => ({
            numero: s.numero,
            tipoSerie: s.tipo_serie,
            pesoKg: s.peso_kg,
            reps: s.reps,
            duracionS: s.duracion_s,
            distanciaM: s.distancia_m,
            rpe: s.rpe,
            completada: s.completada,
          })),
      })),
  };
}

/** Agrupa ejercicios consecutivos con el mismo grupo de superserie (mockup 4). */
export function bloquesDeEjercicios(ejercicios: readonly EjercicioDelDetalle[]): { superserie: boolean; ejercicios: EjercicioDelDetalle[] }[] {
  const bloques: { superserie: boolean; ejercicios: EjercicioDelDetalle[] }[] = [];
  for (const e of ejercicios) {
    const anterior = bloques.at(-1);
    const grupoAnterior = anterior?.ejercicios.at(-1)?.grupoSuperserie ?? null;
    if (anterior && e.grupoSuperserie != null && grupoAnterior === e.grupoSuperserie) {
      anterior.ejercicios.push(e);
      anterior.superserie = true;
    } else bloques.push({ superserie: false, ejercicios: [e] });
  }
  return bloques;
}

// -----------------------------------------------------------------------------
// Comentarios (design D7)
// -----------------------------------------------------------------------------

export async function comentariosDelEntrenamiento(supabase: Supabase, entrenamientoId: string): Promise<ComentarioDeEntrenamiento[]> {
  if (!esUuid(entrenamientoId)) return [];
  return comentariosDeEntrenamientoDesdeServidor(sinError(await supabase.rpc("comentarios_de_entrenamiento", { p_entrenamiento: entrenamientoId })));
}

const CODIGOS_COMENTARIO = { texto: "TEXTO_INVALIDO", entrenamientoId: "SIN_PERMISO", comentarioId: "SIN_PERMISO" };

/** La base decide si puede comentar (RLS) y si la cadena está activa (CADENA_SUSPENDIDA). */
export async function comentar(supabase: Supabase, datos: ComentarioNuevo): Promise<string> {
  const d = validar(comentarioNuevoSchema, datos, CODIGOS_COMENTARIO);
  const r = await supabase.from("comentario").insert({ entrenamiento_id: d.entrenamientoId, texto: d.texto }).select("id").single();
  if (r.error) throw r.error;
  return r.data.id;
}

/** La RLS filtra en silencio lo ajeno: si no cambió ninguna fila, no tenía permiso. */
export async function editarComentario(supabase: Supabase, datos: ComentarioEdicion): Promise<void> {
  const d = validar(comentarioEdicionSchema, datos, CODIGOS_COMENTARIO);
  const filas = sinError(await supabase.from("comentario").update({ texto: d.texto }).eq("id", d.comentarioId).select("id"));
  if (filas.length === 0) throw error("SIN_PERMISO");
}

export async function borrarComentario(supabase: Supabase, comentarioId: string): Promise<void> {
  if (!esUuid(comentarioId)) throw error("SIN_PERMISO");
  const filas = sinError(await supabase.from("comentario").delete().eq("id", comentarioId).select("id"));
  if (filas.length === 0) throw error("SIN_PERMISO");
}
