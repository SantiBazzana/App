import { z } from "zod";
import { tipoEjercicioSchema, tipoSerieSchema, type TipoEjercicio } from "../dominio/enums";
import { metricasDeSesion, type SesionDeEjercicio } from "../entrenamiento/progreso";
import type { SerieParaMetricas } from "../entrenamiento/tipos";

/**
 * Seguimiento del entrenador y comentarios (C-40). Valida lo que manda el panel y lo que devuelven
 * las RPC (regla dura 5), y arma el progreso de un ejercicio con los cálculos que ya existen.
 */

// ---------------------------------------------------------------------------------------------
// Comentario
// ---------------------------------------------------------------------------------------------

export const MAX_COMENTARIO = 1000;

/** Igual que el check de la tabla: recortado, de 1 a 1000 caracteres. */
export const comentarioTextoSchema = z.string().trim().min(1).max(MAX_COMENTARIO);

export const comentarioNuevoSchema = z.object({
  entrenamientoId: z.uuid(),
  texto: comentarioTextoSchema,
});
export type ComentarioNuevo = z.infer<typeof comentarioNuevoSchema>;

export const comentarioEdicionSchema = z.object({
  comentarioId: z.uuid(),
  texto: comentarioTextoSchema,
});
export type ComentarioEdicion = z.infer<typeof comentarioEdicionSchema>;

// ---------------------------------------------------------------------------------------------
// Filas de las RPC (Postgres devuelve bigint y numeric como texto o número según el cliente)
// ---------------------------------------------------------------------------------------------

const numero = z.coerce.number();
const textoONulo = z.string().nullable();
const numeroONulo = z.number().nullable().optional().transform((v) => v ?? null);

const socioVisibleSchema = z
  .object({
    usuario_id: z.string(),
    nombre: textoONulo,
    apellido: textoONulo,
    sedes: z.array(z.string()),
    ultimo_entrenamiento: textoONulo,
    entrenamientos_4_semanas: numero,
  })
  .transform((f) => ({
    usuarioId: f.usuario_id,
    nombre: f.nombre,
    apellido: f.apellido,
    sedes: f.sedes,
    ultimoEntrenamiento: f.ultimo_entrenamiento,
    entrenamientos4Semanas: f.entrenamientos_4_semanas,
  }));
export type SocioVisible = z.output<typeof socioVisibleSchema>;
export const sociosVisiblesDesdeServidor = (filas: unknown): SocioVisible[] => z.array(socioVisibleSchema).parse(filas);

const resumenSchema = z
  .object({
    total_visibles: numero,
    ultimo: textoONulo,
    recientes: z.array(z.object({ inicio: z.string(), volumenKg: numero })),
  })
  .transform((f) => ({ totalVisibles: f.total_visibles, ultimo: f.ultimo, recientes: f.recientes }));
export type ResumenSocio = z.output<typeof resumenSchema>;
export function resumenSocioDesdeServidor(filas: unknown): ResumenSocio {
  const [fila] = z.array(resumenSchema).parse(filas);
  return fila ?? { totalVisibles: 0, ultimo: null, recientes: [] };
}

const entrenamientoVisibleSchema = z
  .object({
    id: z.string(),
    titulo: z.string(),
    inicio: z.string(),
    fin: z.string(),
    duracion_s: numero,
    volumen_kg: numero,
    series_total: numero,
    comentarios: numero,
  })
  .transform((f) => ({
    id: f.id,
    titulo: f.titulo,
    inicio: f.inicio,
    fin: f.fin,
    duracionS: f.duracion_s,
    volumenKg: f.volumen_kg,
    seriesTotal: f.series_total,
    comentarios: f.comentarios,
  }));
export type EntrenamientoVisible = z.output<typeof entrenamientoVisibleSchema>;
export const entrenamientosVisiblesDesdeServidor = (filas: unknown): EntrenamientoVisible[] =>
  z.array(entrenamientoVisibleSchema).parse(filas);

const ejercicioVisibleSchema = z
  .object({ ejercicio_id: z.string(), nombre: z.string(), tipo: tipoEjercicioSchema, sesiones: numero, ultima: z.string() })
  .transform((f) => ({ ejercicioId: f.ejercicio_id, nombre: f.nombre, tipo: f.tipo, sesiones: f.sesiones, ultima: f.ultima }));
export type EjercicioVisible = z.output<typeof ejercicioVisibleSchema>;
export const ejerciciosVisiblesDesdeServidor = (filas: unknown): EjercicioVisible[] => z.array(ejercicioVisibleSchema).parse(filas);

const sesionVisibleSchema = z
  .object({
    entrenamiento_id: z.string(),
    inicio: z.string(),
    tipo_ejercicio: tipoEjercicioSchema,
    peso_corporal_kg: z.coerce.number().nullable(),
    series: z.array(
      z.object({ tipoSerie: tipoSerieSchema, pesoKg: numeroONulo, reps: numeroONulo, duracionS: numeroONulo, distanciaM: numeroONulo }),
    ),
  })
  .transform((f) => ({
    entrenamientoId: f.entrenamiento_id,
    inicio: f.inicio,
    tipo: f.tipo_ejercicio,
    pesoCorporalKg: f.peso_corporal_kg,
    // El servidor devuelve solo series completadas que no son de calentamiento.
    series: f.series.map((s): SerieParaMetricas & { tipoSerie: typeof s.tipoSerie } => ({
      tipoSerie: s.tipoSerie,
      completada: true,
      pesoKg: s.pesoKg,
      reps: s.reps,
      duracionS: s.duracionS,
      distanciaM: s.distanciaM,
    })),
  }));
export type SesionVisible = z.output<typeof sesionVisibleSchema>;
export const sesionesVisiblesDesdeServidor = (filas: unknown): SesionVisible[] => z.array(sesionVisibleSchema).parse(filas);

const comentarioDeEntrenamientoSchema = z
  .object({
    id: z.string(),
    texto: z.string(),
    creado_en: z.string(),
    editado: z.boolean(),
    autor_id: z.string(),
    autor_nombre: textoONulo,
    autor_apellido: textoONulo,
    es_propio: z.boolean(),
  })
  .transform((f) => ({
    id: f.id,
    texto: f.texto,
    creadoEn: f.creado_en,
    editado: f.editado,
    autorId: f.autor_id,
    autorNombre: f.autor_nombre,
    autorApellido: f.autor_apellido,
    esPropio: f.es_propio,
  }));
export type ComentarioDeEntrenamiento = z.output<typeof comentarioDeEntrenamientoSchema>;
export const comentariosDeEntrenamientoDesdeServidor = (filas: unknown): ComentarioDeEntrenamiento[] =>
  z.array(comentarioDeEntrenamientoSchema).parse(filas);

const miComentarioSchema = z
  .object({
    id: z.string(),
    texto: z.string(),
    creado_en: z.string(),
    editado: z.boolean(),
    leido: z.boolean(),
    entrenamiento_id: z.string(),
    entrenamiento_titulo: z.string(),
    entrenamiento_inicio: z.string(),
    autor_nombre: textoONulo,
    autor_apellido: textoONulo,
  })
  .transform((f) => ({
    id: f.id,
    texto: f.texto,
    creadoEn: f.creado_en,
    editado: f.editado,
    leido: f.leido,
    entrenamientoId: f.entrenamiento_id,
    entrenamientoTitulo: f.entrenamiento_titulo,
    entrenamientoInicio: f.entrenamiento_inicio,
    autorNombre: f.autor_nombre,
    autorApellido: f.autor_apellido,
  }));
export type MiComentario = z.output<typeof miComentarioSchema>;
export const misComentariosDesdeServidor = (filas: unknown): MiComentario[] => z.array(miComentarioSchema).parse(filas);

const noLeidosSchema = z
  .object({ cantidad: numero, ultimo_texto: textoONulo, ultimo_autor_nombre: textoONulo, ultimo_autor_apellido: textoONulo })
  .transform((f) => ({
    cantidad: f.cantidad,
    ultimoTexto: f.ultimo_texto,
    ultimoAutorNombre: f.ultimo_autor_nombre,
    ultimoAutorApellido: f.ultimo_autor_apellido,
  }));
export type NoLeidos = z.output<typeof noLeidosSchema>;
export function noLeidosDesdeServidor(filas: unknown): NoLeidos {
  const [fila] = z.array(noLeidosSchema).parse(filas);
  return fila ?? { cantidad: 0, ultimoTexto: null, ultimoAutorNombre: null, ultimoAutorApellido: null };
}

// ---------------------------------------------------------------------------------------------
// Progreso de un ejercicio (design D3): sobre series crudas visibles, nunca sobre record_personal
// ---------------------------------------------------------------------------------------------

export interface PuntoDeProgreso {
  inicio: string;
  mejorPesoKg: number | null;
  mejor1RM: number | null;
}

export interface MejorValor {
  valor: number;
  /** Inicio de la sesión en la que se logró; ante empate, la más vieja. */
  inicio: string;
}

export interface ProgresoDeEjercicio {
  puntos: PuntoDeProgreso[];
  mejorPeso: MejorValor | null;
  mejor1RM: MejorValor | null;
}

function mejorDe(puntos: readonly PuntoDeProgreso[], valor: (p: PuntoDeProgreso) => number | null): MejorValor | null {
  let mejor: MejorValor | null = null;
  for (const p of puntos) {
    const v = valor(p);
    if (v != null && (mejor == null || v > mejor.valor)) mejor = { valor: v, inicio: p.inicio };
  }
  return mejor;
}

/** Un punto por sesión (de la más vieja a la más nueva) y los mejores valores del período. */
export function progresoDeEjercicio(tipo: TipoEjercicio, sesiones: readonly SesionDeEjercicio[]): ProgresoDeEjercicio {
  const puntos = [...sesiones]
    .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))
    .map((s) => {
      const m = metricasDeSesion(tipo, s.series, s.pesoCorporalKg);
      return { inicio: s.inicio, mejorPesoKg: m.mejorPesoKg, mejor1RM: m.mejor1RM };
    });
  return { puntos, mejorPeso: mejorDe(puntos, (p) => p.mejorPesoKg), mejor1RM: mejorDe(puntos, (p) => p.mejor1RM) };
}
