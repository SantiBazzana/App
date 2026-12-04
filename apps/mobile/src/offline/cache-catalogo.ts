import { musculoSchema, propietarioRutinaSchema, tipoEjercicioSchema } from "@app/shared";
import { z } from "zod";
import type { DetalleRutina, InfoEjercicio } from "@/lib/rutinas";
import { texto } from "./base/base-local";
import { isoAhora, type Contexto } from "./contexto";
import type { Empezar } from "./sesion-local";

/**
 * Rutinas y ejercicios para entrenar sin señal (C-15, D12). Lo que la app trae con conexión se
 * guarda en `cache_catalogo` como JSON, por socio y cadena, y se valida con Zod al leerlo: un dato
 * que no tiene la forma esperada se descarta. Las pantallas de C-13 no cambian.
 */

/** Lo mínimo de un ejercicio para entrenarlo sin conexión. */
export type EjercicioSinConexion = Omit<InfoEjercicio, "borrado">;

const nulo = <T extends z.ZodType>(t: T) => t.nullable();

const ejercicioSchema = z.object({
  id: z.string(),
  nombre: z.string(),
  tipo: tipoEjercicioSchema,
  musculoPrimario: musculoSchema,
  // C-17: para los músculos trabajados del resumen. Un dato guardado antes no lo tiene: lista vacía.
  musculosSecundarios: z.array(musculoSchema).default([]),
  mediaPath: nulo(z.string()),
});

const rutinaSchema = z.object({
  id: z.string(),
  propietario: propietarioRutinaSchema,
  gimnasioId: nulo(z.string()),
  usuarioId: nulo(z.string()),
  carpetaId: nulo(z.string()),
  nombre: z.string(),
  notas: nulo(z.string()),
  esPlantilla: z.boolean(),
  origenRutinaId: nulo(z.string()),
  origenPropietario: nulo(propietarioRutinaSchema),
  ejercicios: z.array(
    z.object({
      id: z.string(),
      ejercicioId: z.string(),
      orden: z.number(),
      grupoSuperserie: nulo(z.number()),
      seriesObjetivo: nulo(z.number()),
      pesoObjetivoKg: nulo(z.number()),
      repsObjetivo: nulo(z.number()),
      repsMin: nulo(z.number()),
      repsMax: nulo(z.number()),
      duracionObjetivoS: nulo(z.number()),
      distanciaObjetivoM: nulo(z.number()),
      descansoS: nulo(z.number()),
      notas: nulo(z.string()),
      ejercicio: ejercicioSchema.extend({ borrado: z.boolean() }),
    }),
  ),
}) satisfies z.ZodType<DetalleRutina>;

type Duenio = Pick<Contexto, "base" | "usuarioId" | "gimnasioId" | "ahora">;
type Tipo = "rutina" | "ejercicio";

function leer<T>(esquema: z.ZodType<T>, crudo: string): T | null {
  try {
    const r = esquema.safeParse(JSON.parse(crudo));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

async function guardar(ctx: Duenio, tipo: Tipo, items: readonly { id: string }[]): Promise<void> {
  if (items.length === 0) return;
  await ctx.base.transaccion(async (tx) => {
    for (const item of items) {
      await tx.ejecutar(
        `insert into cache_catalogo (usuario_id, gimnasio_id, tipo, id, datos, actualizado_en) values (?, ?, ?, ?, ?, ?)
         on conflict (usuario_id, gimnasio_id, tipo, id) do update set datos = excluded.datos, actualizado_en = excluded.actualizado_en`,
        [ctx.usuarioId, ctx.gimnasioId, tipo, item.id, JSON.stringify(item), isoAhora(ctx)],
      );
    }
  });
}

async function listar<T>(ctx: Duenio, tipo: Tipo, esquema: z.ZodType<T>, id?: string): Promise<T[]> {
  const filas = await ctx.base.consultar(
    `select datos from cache_catalogo where usuario_id = ? and gimnasio_id = ? and tipo = ? ${id ? "and id = ?" : ""}
      order by actualizado_en, id`,
    id ? [ctx.usuarioId, ctx.gimnasioId, tipo, id] : [ctx.usuarioId, ctx.gimnasioId, tipo],
  );
  return filas.flatMap((f) => {
    const v = leer(esquema, texto(f, "datos"));
    return v === null ? [] : [v];
  });
}

const ejerciciosDe = (r: DetalleRutina): EjercicioSinConexion[] =>
  r.ejercicios.map(({ ejercicio: { borrado: _borrado, ...e } }) => e);

/** Write-through del detalle de una rutina (y de sus ejercicios). */
export async function guardarRutina(ctx: Duenio, rutina: DetalleRutina): Promise<void> {
  await guardar(ctx, "rutina", [rutina]);
  await guardar(ctx, "ejercicio", ejerciciosDe(rutina));
}

/** Refresco al abrir con conexión: las rutinas del socio (propias y asignadas) reemplazan a las guardadas. */
export async function reemplazarRutinas(ctx: Duenio, rutinas: readonly DetalleRutina[]): Promise<void> {
  await ctx.base.ejecutar("delete from cache_catalogo where usuario_id = ? and gimnasio_id = ? and tipo = 'rutina'", [
    ctx.usuarioId,
    ctx.gimnasioId,
  ]);
  await guardar(ctx, "rutina", rutinas);
  await guardar(ctx, "ejercicio", rutinas.flatMap(ejerciciosDe));
}

export async function guardarEjercicios(ctx: Duenio, ejercicios: readonly EjercicioSinConexion[]): Promise<void> {
  await guardar(
    ctx,
    "ejercicio",
    ejercicios.map(({ id, nombre, tipo, musculoPrimario, musculosSecundarios, mediaPath }) => ({
      id,
      nombre,
      tipo,
      musculoPrimario,
      musculosSecundarios,
      mediaPath,
    })),
  );
}

export const rutinasSinConexion = (ctx: Duenio) => listar(ctx, "rutina", rutinaSchema);

export async function rutinaSinConexion(ctx: Duenio, id: string): Promise<DetalleRutina | null> {
  return (await listar(ctx, "rutina", rutinaSchema, id))[0] ?? null;
}

export const ejerciciosSinConexion = (ctx: Duenio) => listar(ctx, "ejercicio", ejercicioSchema);

/** Datos para empezar una sesión desde una rutina (D5): ejercicios en orden, sin los borrados. */
export function planDeRutina(r: DetalleRutina): Empezar {
  return {
    titulo: r.nombre,
    rutinaId: r.id,
    ejercicios: [...r.ejercicios]
      .sort((a, b) => a.orden - b.orden)
      .filter((e) => !e.ejercicio.borrado)
      .map((e) => ({
        ejercicioId: e.ejercicioId,
        tipoEjercicio: e.ejercicio.tipo,
        grupoSuperserie: e.grupoSuperserie,
        descansoS: e.descansoS,
        nota: e.notas,
        seriesObjetivo: e.seriesObjetivo,
        pesoObjetivoKg: e.pesoObjetivoKg,
        repsObjetivo: e.repsObjetivo ?? e.repsMax ?? e.repsMin,
        duracionObjetivoS: e.duracionObjetivoS,
        distanciaObjetivoM: e.distanciaObjetivoM,
      })),
  };
}
