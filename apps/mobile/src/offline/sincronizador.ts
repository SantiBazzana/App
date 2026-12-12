import {
  CAMPOS_POR_TIPO_EJERCICIO,
  TIPOS_EJERCICIO,
  tipoEjercicioSchema,
  tipoRecordSchema,
  tipoSerieSchema,
  type EntrenamientoSync,
  type TipoEjercicio,
} from "@app/shared";
import { z } from "zod";
import { aEntero, numero, texto, textoONulo, type BaseLocal, type Consultas } from "./base/base-local";
import { armarPedido } from "./armar-pedido";
import { ErrorOffline, isoAhora, type Contexto } from "./contexto";
import { filaPropia } from "./lectura";

/**
 * Outbox y sincronizador (C-15, D6 y D7). Manda de a un entrenamiento, del más viejo al más nuevo,
 * a `sync_entrenamiento`. Reintentar la misma versión no cambia nada en el servidor, así que los
 * reintentos nunca duplican. Ningún entrenamiento se descarta: los errores transitorios se
 * reintentan sin límite y los definitivos quedan rechazados en el teléfono (RN-EN-01).
 */

/** Lo que la capa necesita del servidor. En la app lo implementa `servidor-supabase.ts`. */
export interface Servidor {
  sincronizar(pedido: EntrenamientoSync): Promise<unknown>;
  subirFoto(ruta: string, archivoLocal: string): Promise<void>;
  /** Filas de `ultimas_series_por_ejercicio` (D11). */
  ultimasSeries(gimnasioId: string): Promise<unknown>;
}

export interface OpcionesSync {
  servidor: Servidor;
  hayRed: () => Promise<boolean>;
  /** Número al azar en [0, 1) para la variación del backoff. */
  azar?: () => number;
}

export interface ResultadoProceso {
  enviados: number;
  /** Cuándo vence el próximo reintento pendiente del socio, o null si no queda nada. */
  proximoIntento: string | null;
}

export const ESPERA_BASE_MS = 5_000;
export const ESPERA_MAXIMA_MS = 15 * 60_000;
export const ESPERA_SUSPENDIDA_MS = 60 * 60_000;
const VARIACION = 0.2;

/** min(5 s × 2^intentos, 15 min), con ±20 % al azar y sin pasar el tope (D7). */
export function esperaDeReintento(intentos: number, azar: () => number = Math.random): number {
  const base = Math.min(ESPERA_BASE_MS * 2 ** intentos, ESPERA_MAXIMA_MS);
  return Math.min(Math.round(base * (1 - VARIACION + 2 * VARIACION * azar())), ESPERA_MAXIMA_MS);
}

// ---------------------------------------------------------------------------
// Errores
// ---------------------------------------------------------------------------

const DEFINITIVOS = [
  "DATOS_INVALIDOS",
  "CAMPO_NO_PERMITIDO",
  "EJERCICIO_NO_PERMITIDO",
  "ENTRENAMIENTO_AJENO",
  "SESION_EN_CURSO",
] as const;
const RED = /network request failed|failed to fetch|networkerror|load failed|fetch failed|timeout|aborted/i;

export type Clasificacion =
  | { tipo: "definitivo"; codigo: string }
  | { tipo: "suspendida"; codigo: "CADENA_SUSPENDIDA" }
  | { tipo: "transitorio"; codigo: string };

/** Errores de la base que no se arreglan reintentando → definitivos; todo lo demás se reintenta. */
export function clasificarError(error: unknown): Clasificacion {
  if (error instanceof ErrorOffline && error.codigo === "DATOS_INVALIDOS") return { tipo: "definitivo", codigo: "DATOS_INVALIDOS" };
  if (typeof error !== "object" || error === null) return { tipo: "transitorio", codigo: "DESCONOCIDO" };
  const code = "code" in error && typeof error.code === "string" ? error.code : "";
  const message = "message" in error && typeof error.message === "string" ? error.message : "";
  if (message === "CADENA_SUSPENDIDA") return { tipo: "suspendida", codigo: "CADENA_SUSPENDIDA" };
  const propio = DEFINITIVOS.find((c) => c === message);
  if (propio) return { tipo: "definitivo", codigo: propio };
  if (/^(22|23)\d{3}$/.test(code) || code === "21000") return { tipo: "definitivo", codigo: "DATOS_INVALIDOS" };
  if (RED.test(message)) return { tipo: "transitorio", codigo: "SIN_CONEXION" };
  return { tipo: "transitorio", codigo: "DESCONOCIDO" };
}

// ---------------------------------------------------------------------------
// Respuesta del servidor (C-14 D3)
// ---------------------------------------------------------------------------

const fecha = z.string().transform((v, c) => {
  const ms = Date.parse(v);
  if (Number.isNaN(ms)) {
    c.addIssue({ code: "custom", message: "Fecha inválida" });
    return z.NEVER;
  }
  return new Date(ms).toISOString();
});
const nulo = <T extends z.ZodType>(t: T) => t.nullish().transform((v): z.output<T> | null => v ?? null);

export const respuestaSyncSchema = z.object({
  id: z.string(),
  version: z.int().min(1),
  rutinaId: nulo(z.string()),
  sedeId: nulo(z.string()),
  titulo: z.string(),
  notas: nulo(z.string()),
  inicio: fecha,
  fin: nulo(fecha),
  pesoCorporalKg: nulo(z.number()),
  visibleEntrenador: z.boolean(),
  fotoPath: nulo(z.string()),
  borrado: z.boolean(),
  ejercicios: z.array(
    z.object({
      id: z.string(),
      ejercicioId: z.string(),
      orden: z.int(),
      grupoSuperserie: nulo(z.int()),
      nota: nulo(z.string()),
      descansoS: nulo(z.int()),
      series: z.array(
        z.object({
          id: z.string(),
          numero: z.int(),
          tipoSerie: tipoSerieSchema,
          pesoKg: nulo(z.number()),
          reps: nulo(z.int()),
          duracionS: nulo(z.int()),
          distanciaM: nulo(z.number()),
          rpe: nulo(z.number()),
          rir: nulo(z.int()),
          completada: z.boolean(),
          completadaEn: nulo(fecha),
          borrada: z.boolean(),
        }),
      ),
    }),
  ),
  recordsNuevos: z.array(z.object({ ejercicioId: z.string(), tipoRecord: tipoRecordSchema, valor: z.number(), serieId: z.string() })),
  // C-41: un servidor anterior no lo manda.
  logrosNuevos: z.array(z.string()).default([]),
});
export type RespuestaSync = z.output<typeof respuestaSyncSchema>;

/**
 * La respuesta no trae el tipo de cada ejercicio: sale del ejercicio local con el mismo id, o del
 * catálogo guardado, o (último recurso) del primer tipo cuyos campos cubren los datos de las series.
 */
async function tipoParaAdoptar(
  tx: Consultas,
  ctx: Contexto,
  ej: RespuestaSync["ejercicios"][number],
): Promise<TipoEjercicio> {
  const local = await tx.primero("select tipo_ejercicio from ejercicio_local where ejercicio_id = ? limit 1", [ej.ejercicioId]);
  if (local) return tipoEjercicioSchema.parse(texto(local, "tipo_ejercicio"));
  const catalogo = await tx.primero(
    "select datos from cache_catalogo where usuario_id = ? and gimnasio_id = ? and tipo = 'ejercicio' and id = ?",
    [ctx.usuarioId, ctx.gimnasioId, ej.ejercicioId],
  );
  if (catalogo) {
    try {
      const tipo = z.object({ tipo: tipoEjercicioSchema }).safeParse(JSON.parse(texto(catalogo, "datos")));
      if (tipo.success) return tipo.data.tipo;
    } catch {
      // sigue con la inferencia
    }
  }
  const usados = new Set(
    ej.series.flatMap((s) => (["pesoKg", "reps", "duracionS", "distanciaM"] as const).filter((c) => s[c] != null)),
  );
  return TIPOS_EJERCICIO.find((t) => [...usados].every((c) => (CAMPOS_POR_TIPO_EJERCICIO[t] as readonly string[]).includes(c))) ?? "peso_reps";
}

/** Reemplaza la copia local con la del servidor (SU-04: gana la versión mayor). */
async function adoptar(tx: Consultas, ctx: Contexto, r: RespuestaSync): Promise<void> {
  const tipos = new Map<string, TipoEjercicio>();
  for (const ej of r.ejercicios) tipos.set(ej.id, await tipoParaAdoptar(tx, ctx, ej));
  await tx.ejecutar(
    `update entrenamiento_local
        set rutina_id = ?, sede_id = ?, titulo = ?, notas = ?, inicio = ?, fin = ?, peso_corporal_kg = ?,
            visible_entrenador = ?, foto_path = ?, borrado = ?, version = ?, version_enviada = ?
      where id = ?`,
    [
      r.rutinaId,
      r.sedeId,
      r.titulo,
      r.notas,
      r.inicio,
      r.fin,
      r.pesoCorporalKg,
      aEntero(r.visibleEntrenador),
      r.fotoPath,
      aEntero(r.borrado),
      r.version,
      r.version,
      r.id,
    ],
  );
  await tx.ejecutar("delete from ejercicio_local where entrenamiento_id = ?", [r.id]);
  for (const ej of r.ejercicios) {
    await tx.ejecutar(
      `insert into ejercicio_local (id, entrenamiento_id, ejercicio_id, tipo_ejercicio, orden, grupo_superserie, nota, descanso_s)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
      [ej.id, r.id, ej.ejercicioId, tipos.get(ej.id)!, ej.orden, ej.grupoSuperserie, ej.nota, ej.descansoS],
    );
    for (const s of ej.series) {
      await tx.ejecutar(
        `insert into serie_local (id, ejercicio_local_id, numero, tipo_serie, peso_kg, reps, duracion_s, distancia_m, rpe, rir,
                                  completada, completada_en, borrada)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.id,
          ej.id,
          s.numero,
          s.tipoSerie,
          s.pesoKg,
          s.reps,
          s.duracionS,
          s.distanciaM,
          s.rpe,
          s.rir,
          aEntero(s.completada),
          s.completadaEn,
          aEntero(s.borrada),
        ],
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Proceso de la cola
// ---------------------------------------------------------------------------

async function aplicarRespuesta(ctx: Contexto, enviado: EntrenamientoSync, crudo: unknown): Promise<void> {
  const leida = respuestaSyncSchema.safeParse(crudo);
  // Una respuesta que no se entiende se trata como transitoria: el pedido se reintenta, nada se pierde.
  if (!leida.success) throw new Error("RESPUESTA_INVALIDA");
  const r = leida.data;
  await ctx.base.transaccion(async (tx) => {
    const fila = await tx.primero("select * from entrenamiento_local where id = ? and usuario_id = ?", [enviado.id, ctx.usuarioId]);
    if (!fila) return;
    const local = numero(fila, "version");
    const records = JSON.stringify(r.recordsNuevos);
    const logros = JSON.stringify(r.logrosNuevos);
    if (local === enviado.version) {
      if (r.version > enviado.version) await adoptar(tx, ctx, r);
      await tx.ejecutar(
        `update entrenamiento_local
            set version_sincronizada = ?, records_nuevos = ?, logros_nuevos = ?, estado = 'sincronizado', error_codigo = null
          where id = ?`,
        [r.version, records, logros, enviado.id],
      );
      await tx.ejecutar("delete from outbox where entrenamiento_id = ? and version <= ?", [enviado.id, r.version]);
      return;
    }
    // Hubo cambios mientras se mandaba: quedan para la próxima vuelta, con una versión que le gane
    // a la del servidor (si otro dispositivo la subió).
    const nueva = Math.max(local, r.version + 1);
    await tx.ejecutar("update entrenamiento_local set version_sincronizada = ?, records_nuevos = ?, logros_nuevos = ?, version = ? where id = ?", [
      r.version,
      records, logros,
      nueva,
      enviado.id,
    ]);
    await tx.ejecutar("update outbox set version = ? where entrenamiento_id = ?", [nueva, enviado.id]);
  });
}

async function registrarFallo(ctx: Contexto, id: string, error: unknown, azar: () => number): Promise<void> {
  const c = clasificarError(error);
  await ctx.base.transaccion(async (tx) => {
    if (c.tipo === "definitivo") {
      await tx.ejecutar("update entrenamiento_local set estado = 'rechazado', error_codigo = ? where id = ?", [c.codigo, id]);
      await tx.ejecutar("delete from outbox where entrenamiento_id = ?", [id]);
      return;
    }
    const fila = await tx.primero("select intentos from outbox where entrenamiento_id = ?", [id]);
    const intentos = fila ? numero(fila, "intentos") : 0;
    const espera = c.tipo === "suspendida" ? ESPERA_SUSPENDIDA_MS : esperaDeReintento(intentos, azar);
    await tx.ejecutar("update outbox set intentos = ?, proximo_intento = ?, ultimo_error = ? where entrenamiento_id = ?", [
      intentos + 1,
      new Date(ctx.ahora().getTime() + espera).toISOString(),
      c.codigo,
      id,
    ]);
  });
}

/** Arma el pedido y anota qué versión se va a mandar (un cambio posterior tiene que subirla). */
async function prepararEnvio(ctx: Contexto, id: string): Promise<EntrenamientoSync> {
  return ctx.base.transaccion(async (tx) => {
    const pedido = await armarPedido(tx, ctx, id);
    await tx.ejecutar("update entrenamiento_local set version_enviada = max(version_enviada, ?) where id = ?", [pedido.version, id]);
    return pedido;
  });
}

async function proximoIntento(ctx: Contexto): Promise<string | null> {
  const fila = await ctx.base.primero(
    `select min(o.proximo_intento) as proximo from outbox o join entrenamiento_local e on e.id = o.entrenamiento_id
      where e.usuario_id = ? and e.gimnasio_id = ?`,
    [ctx.usuarioId, ctx.gimnasioId],
  );
  return fila ? textoONulo(fila, "proximo") : null;
}

async function procesarUnaVez(ctx: Contexto, opciones: OpcionesSync): Promise<ResultadoProceso> {
  const azar = opciones.azar ?? Math.random;
  let enviados = 0;
  const vencidos = await ctx.base.consultar(
    `select o.entrenamiento_id from outbox o join entrenamiento_local e on e.id = o.entrenamiento_id
      where e.usuario_id = ? and e.gimnasio_id = ? and o.proximo_intento <= ?
      order by o.creado_en, o.entrenamiento_id`,
    [ctx.usuarioId, ctx.gimnasioId, isoAhora(ctx)],
  );
  for (const v of vencidos) {
    // Sin red no se intenta ni se gastan intentos (D9).
    if (!(await opciones.hayRed())) break;
    const id = texto(v, "entrenamiento_id");
    let pedido: EntrenamientoSync;
    try {
      pedido = await prepararEnvio(ctx, id);
    } catch (error) {
      await registrarFallo(ctx, id, error, azar);
      continue;
    }
    try {
      await aplicarRespuesta(ctx, pedido, await opciones.servidor.sincronizar(pedido));
      enviados++;
    } catch (error) {
      await registrarFallo(ctx, id, error, azar);
    }
  }
  return { enviados, proximoIntento: await proximoIntento(ctx) };
}

// Un solo proceso a la vez por base (D7): las llamadas que llegan mientras corre esperan a que
// termine y, si pidieron procesar, se corre una vuelta más al final.
const enMarcha = new WeakMap<BaseLocal, { vuelta: Promise<ResultadoProceso>; otraVez: boolean }>();

export function procesarCola(ctx: Contexto, opciones: OpcionesSync): Promise<ResultadoProceso> {
  const actual = enMarcha.get(ctx.base);
  if (actual) {
    actual.otraVez = true;
    return actual.vuelta;
  }
  const estado = { vuelta: Promise.resolve<ResultadoProceso>({ enviados: 0, proximoIntento: null }), otraVez: false };
  estado.vuelta = (async () => {
    try {
      let total = 0;
      let r: ResultadoProceso;
      do {
        estado.otraVez = false;
        r = await procesarUnaVez(ctx, opciones);
        total += r.enviados;
      } while (estado.otraVez);
      return { ...r, enviados: total };
    } finally {
      enMarcha.delete(ctx.base);
    }
  })();
  enMarcha.set(ctx.base, estado);
  return estado.vuelta;
}

/** Vuelve a la cola un entrenamiento rechazado. */
export async function reintentar(ctx: Contexto, id: string): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const fila = await filaPropia(tx, ctx, id);
    if (texto(fila, "estado") !== "rechazado") return;
    const ahora = isoAhora(ctx);
    await tx.ejecutar("update entrenamiento_local set estado = 'pendiente', error_codigo = null where id = ?", [id]);
    await tx.ejecutar(
      `insert into outbox (entrenamiento_id, version, intentos, proximo_intento, ultimo_error, creado_en)
       values (?, ?, 0, ?, null, ?) on conflict (entrenamiento_id) do nothing`,
      [id, numero(fila, "version"), ahora, ahora],
    );
  });
}

export interface EstadoSincronizacion {
  pendientes: number;
  rechazados: number;
}

export async function estadoSincronizacion(ctx: Pick<Contexto, "base" | "usuarioId" | "gimnasioId">): Promise<EstadoSincronizacion> {
  const fila = await ctx.base.primero(
    `select coalesce(sum(estado = 'pendiente'), 0) as pendientes, coalesce(sum(estado = 'rechazado'), 0) as rechazados
       from entrenamiento_local where usuario_id = ? and gimnasio_id = ?`,
    [ctx.usuarioId, ctx.gimnasioId],
  );
  return { pendientes: numero(fila!, "pendientes"), rechazados: numero(fila!, "rechazados") };
}

/** Si el socio tiene algo sin mandar en cualquier cadena (para avisar antes de cerrar sesión, D8). */
export async function hayPendientes(base: BaseLocal, usuarioId: string): Promise<boolean> {
  const fila = await base.primero(
    "select count(*) as n from entrenamiento_local where usuario_id = ? and estado in ('pendiente', 'rechazado')",
    [usuarioId],
  );
  return numero(fila!, "n") > 0;
}
