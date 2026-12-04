import {
  CAMPOS_POR_TIPO_EJERCICIO,
  MAX_EJERCICIOS_ENTRENAMIENTO,
  MAX_NOTA_EJERCICIO_ENTRENAMIENTO,
  MAX_NOTAS_ENTRENAMIENTO,
  MAX_SERIES_EJERCICIO,
  MAX_TITULO_ENTRENAMIENTO,
  serieRegistradaSchema,
  tipoEjercicioSchema,
  type CampoSerie,
  type TipoEjercicio,
  type TipoSerie,
} from "@app/shared";
import { aEntero, numero, numeroONulo, texto, textoONulo, type Consultas, type Fila } from "./base/base-local";
import { armarPedido } from "./armar-pedido";
import { anteriorDe, registrarAnteriorLocal } from "./cache-anterior";
import { ErrorOffline, isoAhora, type Contexto } from "./contexto";
import { filaPropia, leerConConsultas, serieDesdeFila } from "./lectura";
import type { EntrenamientoLocal, SerieAnterior, SerieLocal } from "./tipos";

/**
 * Sesión de entrenamiento en el teléfono (C-15, D5). Cada operación es una transacción: cuando la
 * promesa termina, el cambio ya está en disco y un cierre forzado no lo pierde (RN-EN-01). Los
 * valores se validan con los esquemas de `packages/shared` antes de escribir.
 */

/** Un ejercicio para empezar la sesión o agregarlo, con los objetivos de la rutina si los hay. */
export interface EjercicioParaEmpezar {
  ejercicioId: string;
  tipoEjercicio: TipoEjercicio;
  grupoSuperserie?: number | null;
  descansoS?: number | null;
  nota?: string | null;
  seriesObjetivo?: number | null;
  pesoObjetivoKg?: number | null;
  repsObjetivo?: number | null;
  duracionObjetivoS?: number | null;
  distanciaObjetivoM?: number | null;
}

export interface Empezar {
  titulo: string;
  rutinaId?: string | null;
  sedeId?: string | null;
  pesoCorporalKg?: number | null;
  ejercicios?: readonly EjercicioParaEmpezar[];
}

export type CambiosSerie = Partial<Pick<SerieLocal, "tipoSerie" | "pesoKg" | "reps" | "duracionS" | "distanciaM" | "rpe" | "rir">>;

export interface CambiosEntrenamiento {
  titulo?: string;
  notas?: string | null;
  visibleEntrenador?: boolean;
}

type Valores = Pick<SerieLocal, "tipoSerie" | "pesoKg" | "reps" | "duracionS" | "distanciaM" | "rpe" | "rir">;

const VACIA: Valores = { tipoSerie: "normal", pesoKg: null, reps: null, duracionS: null, distanciaM: null, rpe: null, rir: null };

/** Deja solo los campos que corresponden al tipo de ejercicio (RN-EJ-03). */
function soloCamposDelTipo(tipo: TipoEjercicio, v: Valores): Valores {
  const permitidos: readonly CampoSerie[] = CAMPOS_POR_TIPO_EJERCICIO[tipo];
  const quedar = <K extends CampoSerie>(campo: K) => (permitidos.includes(campo) ? v[campo] : null);
  return { ...v, pesoKg: quedar("pesoKg"), reps: quedar("reps"), duracionS: quedar("duracionS"), distanciaM: quedar("distanciaM") };
}

const desdeAnterior = (a: SerieAnterior): Valores => ({
  tipoSerie: a.tipoSerie,
  pesoKg: a.pesoKg,
  reps: a.reps,
  duracionS: a.duracionS,
  distanciaM: a.distanciaM,
  rpe: a.rpe,
  rir: a.rir,
});

const desdeObjetivo = (ej: EjercicioParaEmpezar): Valores => ({
  ...VACIA,
  pesoKg: ej.pesoObjetivoKg ?? null,
  reps: ej.repsObjetivo ?? null,
  duracionS: ej.duracionObjetivoS ?? null,
  distanciaM: ej.distanciaObjetivoM ?? null,
});

/** Valida una serie completa contra el esquema de shared y el tipo de ejercicio. */
function validarSerie(tipo: TipoEjercicio, s: SerieLocal): void {
  const ok = serieRegistradaSchema.safeParse(s).success;
  const permitidos: readonly CampoSerie[] = CAMPOS_POR_TIPO_EJERCICIO[tipo];
  const camposOk = (["pesoKg", "reps", "duracionS", "distanciaM"] as const).every((c) => s[c] == null || permitidos.includes(c));
  if (!ok || !camposOk) throw new ErrorOffline("DATOS_INVALIDOS");
}

const textoLimitado = (valor: string | null | undefined, max: number): string | null => {
  const limpio = valor?.trim() ?? "";
  if (limpio.length > max) throw new ErrorOffline("DATOS_INVALIDOS");
  return limpio || null;
};

const tituloValido = (titulo: string): string => {
  const limpio = textoLimitado(titulo, MAX_TITULO_ENTRENAMIENTO);
  if (!limpio) throw new ErrorOffline("DATOS_INVALIDOS");
  return limpio;
};

// ---------------------------------------------------------------------------
// Escrituras internas
// ---------------------------------------------------------------------------

async function insertarSerie(tx: Consultas, ejercicioLocalId: string, id: string, n: number, v: Valores): Promise<void> {
  await tx.ejecutar(
    `insert into serie_local (id, ejercicio_local_id, numero, tipo_serie, peso_kg, reps, duracion_s, distancia_m, rpe, rir)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, ejercicioLocalId, n, v.tipoSerie, v.pesoKg, v.reps, v.duracionS, v.distanciaM, v.rpe, v.rir],
  );
}

async function insertarEjercicio(tx: Consultas, ctx: Contexto, entrenamientoId: string, orden: number, ej: EjercicioParaEmpezar) {
  const id = ctx.nuevoId();
  await tx.ejecutar(
    `insert into ejercicio_local (id, entrenamiento_id, ejercicio_id, tipo_ejercicio, orden, grupo_superserie, nota, descanso_s)
     values (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      entrenamientoId,
      ej.ejercicioId,
      ej.tipoEjercicio,
      orden,
      ej.grupoSuperserie ?? null,
      textoLimitado(ej.nota, MAX_NOTA_EJERCICIO_ENTRENAMIENTO),
      ej.descansoS ?? null,
    ],
  );
  // Precarga (RN-EN-03): lo hecho la última vez en esa posición; si no hay, el objetivo de la rutina.
  const anterior = await anteriorDe(tx, ctx, ej.ejercicioId);
  const cantidad = Math.min(Math.max(ej.seriesObjetivo ?? anterior.length, 1), MAX_SERIES_EJERCICIO);
  for (let n = 1; n <= cantidad; n++) {
    const previa = anterior[n - 1];
    const valores = previa ? desdeAnterior(previa) : desdeObjetivo(ej);
    await insertarSerie(tx, id, ctx.nuevoId(), n, soloCamposDelTipo(ej.tipoEjercicio, valores));
  }
  return id;
}

/** Fila del entrenamiento que se puede cambiar (no borrado). */
async function editable(tx: Consultas, ctx: Contexto, id: string): Promise<Fila> {
  const fila = await filaPropia(tx, ctx, id);
  if (numero(fila, "borrado") === 1) throw new ErrorOffline("NO_EDITABLE");
  return fila;
}

/** Encola (o actualiza en la cola) la versión que hay que mandar (D6). */
async function encolar(tx: Consultas, ctx: Contexto, id: string, version: number): Promise<void> {
  const ahora = isoAhora(ctx);
  await tx.ejecutar(
    `insert into outbox (entrenamiento_id, version, intentos, proximo_intento, ultimo_error, creado_en)
     values (?, ?, 0, ?, null, ?)
     on conflict (entrenamiento_id) do update
       set version = excluded.version, intentos = 0, proximo_intento = excluded.proximo_intento, ultimo_error = null`,
    [id, version, ahora, ahora],
  );
}

/**
 * Después de cualquier cambio. En curso: solo la hora. Terminado: si la versión actual ya se mandó,
 * sube la versión (el servidor ignora una versión repetida); queda pendiente y vuelve a la cola.
 */
export async function registrarCambio(tx: Consultas, ctx: Contexto, fila: Fila): Promise<void> {
  const id = texto(fila, "id");
  if (texto(fila, "estado") === "en_curso") {
    await tx.ejecutar("update entrenamiento_local set actualizado_en = ? where id = ?", [isoAhora(ctx), id]);
    return;
  }
  const actual = numero(fila, "version");
  const version = actual <= numero(fila, "version_enviada") ? actual + 1 : actual;
  await tx.ejecutar(
    "update entrenamiento_local set version = ?, estado = 'pendiente', error_codigo = null, actualizado_en = ? where id = ?",
    [version, isoAhora(ctx), id],
  );
  await encolar(tx, ctx, id, version);
}

const tipoDe = (ej: Fila): TipoEjercicio => tipoEjercicioSchema.parse(texto(ej, "tipo_ejercicio"));

async function ejercicioPropio(tx: Consultas, ctx: Contexto, ejercicioLocalId: string) {
  const ej = await tx.primero("select * from ejercicio_local where id = ?", [ejercicioLocalId]);
  if (!ej) throw new ErrorOffline("NO_ENCONTRADO");
  const fila = await editable(tx, ctx, texto(ej, "entrenamiento_id"));
  return { ej, fila };
}

async function seriePropia(tx: Consultas, ctx: Contexto, serieId: string) {
  const s = await tx.primero("select * from serie_local where id = ? and borrada = 0", [serieId]);
  if (!s) throw new ErrorOffline("NO_ENCONTRADO");
  const { ej, fila } = await ejercicioPropio(tx, ctx, texto(s, "ejercicio_local_id"));
  return { s, ej, fila };
}

/** Renumera 1..n las series vivas de un ejercicio. */
async function renumerar(tx: Consultas, ejercicioLocalId: string): Promise<void> {
  const vivas = await tx.consultar("select id from serie_local where ejercicio_local_id = ? and borrada = 0 order by numero, id", [
    ejercicioLocalId,
  ]);
  for (const [i, f] of vivas.entries()) {
    await tx.ejecutar("update serie_local set numero = ? where id = ?", [i + 1, texto(f, "id")]);
  }
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export async function empezar(ctx: Contexto, datos: Empezar): Promise<string> {
  const ejercicios = datos.ejercicios ?? [];
  if (ejercicios.length > MAX_EJERCICIOS_ENTRENAMIENTO) throw new ErrorOffline("LIMITE");
  const titulo = tituloValido(datos.titulo);
  return ctx.base.transaccion(async (tx) => {
    const enCurso = await tx.primero(
      "select id from entrenamiento_local where usuario_id = ? and gimnasio_id = ? and estado = 'en_curso'",
      [ctx.usuarioId, ctx.gimnasioId],
    );
    if (enCurso) throw new ErrorOffline("SESION_EN_CURSO");
    const id = ctx.nuevoId();
    const ahora = isoAhora(ctx);
    await tx.ejecutar(
      `insert into entrenamiento_local
         (id, usuario_id, gimnasio_id, dispositivo_id, rutina_id, sede_id, titulo, inicio, peso_corporal_kg, estado, actualizado_en)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, 'en_curso', ?)`,
      [
        id,
        ctx.usuarioId,
        ctx.gimnasioId,
        ctx.dispositivoId,
        datos.rutinaId ?? null,
        datos.sedeId ?? null,
        titulo,
        ahora,
        datos.pesoCorporalKg ?? null,
        ahora,
      ],
    );
    for (const [i, ej] of ejercicios.entries()) await insertarEjercicio(tx, ctx, id, i + 1, ej);
    return id;
  });
}

/** La sesión en curso del socio en la cadena activa (para ofrecer retomarla), o null. */
export async function sesionEnCurso(ctx: Contexto): Promise<EntrenamientoLocal | null> {
  return ctx.base.transaccion(async (tx) => {
    const fila = await tx.primero(
      "select id from entrenamiento_local where usuario_id = ? and gimnasio_id = ? and estado = 'en_curso'",
      [ctx.usuarioId, ctx.gimnasioId],
    );
    return fila ? leerConConsultas(tx, ctx, texto(fila, "id")) : null;
  });
}

export function leerEntrenamiento(ctx: Contexto, id: string): Promise<EntrenamientoLocal> {
  return ctx.base.transaccion((tx) => leerConConsultas(tx, ctx, id));
}

export async function agregarEjercicio(ctx: Contexto, entrenamientoId: string, ej: EjercicioParaEmpezar): Promise<string> {
  return ctx.base.transaccion(async (tx) => {
    const fila = await editable(tx, ctx, entrenamientoId);
    const max = await tx.primero("select count(*) as n, coalesce(max(orden), 0) as orden from ejercicio_local where entrenamiento_id = ?", [
      entrenamientoId,
    ]);
    if (numero(max!, "n") >= MAX_EJERCICIOS_ENTRENAMIENTO) throw new ErrorOffline("LIMITE");
    const id = await insertarEjercicio(tx, ctx, entrenamientoId, numero(max!, "orden") + 1, ej);
    await registrarCambio(tx, ctx, fila);
    return id;
  });
}

export async function quitarEjercicio(ctx: Contexto, ejercicioLocalId: string): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const { fila } = await ejercicioPropio(tx, ctx, ejercicioLocalId);
    // El servidor quita los ejercicios que no vienen en el pedido: se puede borrar de verdad.
    await tx.ejecutar("delete from ejercicio_local where id = ?", [ejercicioLocalId]);
    const restantes = await tx.consultar("select id from ejercicio_local where entrenamiento_id = ? order by orden, id", [
      texto(fila, "id"),
    ]);
    for (const [i, f] of restantes.entries()) {
      await tx.ejecutar("update ejercicio_local set orden = ? where id = ?", [i + 1, texto(f, "id")]);
    }
    await registrarCambio(tx, ctx, fila);
  });
}

export async function reordenarEjercicios(ctx: Contexto, entrenamientoId: string, ids: readonly string[]): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const fila = await editable(tx, ctx, entrenamientoId);
    const actuales = (await tx.consultar("select id from ejercicio_local where entrenamiento_id = ?", [entrenamientoId])).map((f) =>
      texto(f, "id"),
    );
    const mismos = actuales.length === ids.length && actuales.every((id) => ids.includes(id));
    if (!mismos) throw new ErrorOffline("DATOS_INVALIDOS");
    for (const [i, id] of ids.entries()) await tx.ejecutar("update ejercicio_local set orden = ? where id = ?", [i + 1, id]);
    await registrarCambio(tx, ctx, fila);
  });
}

export async function editarEjercicio(
  ctx: Contexto,
  ejercicioLocalId: string,
  cambios: { nota?: string | null; descansoS?: number | null; grupoSuperserie?: number | null },
): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const { ej, fila } = await ejercicioPropio(tx, ctx, ejercicioLocalId);
    const nota = "nota" in cambios ? textoLimitado(cambios.nota, MAX_NOTA_EJERCICIO_ENTRENAMIENTO) : textoONulo(ej, "nota");
    const descanso = "descansoS" in cambios ? (cambios.descansoS ?? null) : numeroONulo(ej, "descanso_s");
    const grupo = "grupoSuperserie" in cambios ? (cambios.grupoSuperserie ?? null) : numeroONulo(ej, "grupo_superserie");
    const enRango = (v: number | null, max: number, min = 0) => v == null || (Number.isInteger(v) && v >= min && v <= max);
    if (!enRango(descanso, 3600) || !enRango(grupo, 50, 1)) throw new ErrorOffline("DATOS_INVALIDOS");
    await tx.ejecutar("update ejercicio_local set nota = ?, descanso_s = ?, grupo_superserie = ? where id = ?", [
      nota,
      descanso,
      grupo,
      ejercicioLocalId,
    ]);
    await registrarCambio(tx, ctx, fila);
  });
}

/**
 * Cambia el ejercicio de una posición de la sesión en curso (C-16, D10): conserva orden, superserie,
 * descanso y nota; borra sus series (la sesión en curso nunca se mandó) y crea la misma cantidad para
 * el nuevo, con lo de su última vez o vacías.
 */
export async function reemplazarEjercicio(
  ctx: Contexto,
  ejercicioLocalId: string,
  nuevo: { ejercicioId: string; tipoEjercicio: TipoEjercicio },
): Promise<void> {
  const tipo = tipoEjercicioSchema.safeParse(nuevo.tipoEjercicio);
  if (!tipo.success) throw new ErrorOffline("DATOS_INVALIDOS");
  await ctx.base.transaccion(async (tx) => {
    const { fila } = await ejercicioPropio(tx, ctx, ejercicioLocalId);
    if (texto(fila, "estado") !== "en_curso") throw new ErrorOffline("NO_EDITABLE");
    const vivas = await tx.primero("select count(*) as n from serie_local where ejercicio_local_id = ? and borrada = 0", [
      ejercicioLocalId,
    ]);
    const cantidad = Math.min(Math.max(numero(vivas!, "n"), 1), MAX_SERIES_EJERCICIO);
    await tx.ejecutar("delete from serie_local where ejercicio_local_id = ?", [ejercicioLocalId]);
    await tx.ejecutar("update ejercicio_local set ejercicio_id = ?, tipo_ejercicio = ? where id = ?", [
      nuevo.ejercicioId,
      tipo.data,
      ejercicioLocalId,
    ]);
    const anterior = await anteriorDe(tx, ctx, nuevo.ejercicioId);
    for (let n = 1; n <= cantidad; n++) {
      const previa = anterior[n - 1];
      await insertarSerie(tx, ejercicioLocalId, ctx.nuevoId(), n, soloCamposDelTipo(tipo.data, previa ? desdeAnterior(previa) : VACIA));
    }
    await registrarCambio(tx, ctx, fila);
  });
}

export async function agregarSerie(ctx: Contexto, ejercicioLocalId: string): Promise<string> {
  return ctx.base.transaccion(async (tx) => {
    const { ej, fila } = await ejercicioPropio(tx, ctx, ejercicioLocalId);
    const vivas = await tx.consultar("select * from serie_local where ejercicio_local_id = ? and borrada = 0 order by numero, id", [
      ejercicioLocalId,
    ]);
    if (vivas.length >= MAX_SERIES_EJERCICIO) throw new ErrorOffline("LIMITE");
    const tipo = tipoDe(ej);
    const n = vivas.length + 1;
    const previa = (await anteriorDe(tx, ctx, texto(ej, "ejercicio_id")))[n - 1];
    const ultima = vivas.at(-1);
    const valores: Valores = previa
      ? desdeAnterior(previa)
      : ultima
        ? { ...serieDesdeFila(ultima), tipoSerie: "normal" satisfies TipoSerie }
        : VACIA;
    const id = ctx.nuevoId();
    await insertarSerie(tx, ejercicioLocalId, id, n, soloCamposDelTipo(tipo, valores));
    await registrarCambio(tx, ctx, fila);
    return id;
  });
}

export async function editarSerie(ctx: Contexto, serieId: string, cambios: CambiosSerie): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const { s, ej, fila } = await seriePropia(tx, ctx, serieId);
    const nueva: SerieLocal = { ...serieDesdeFila(s), ...cambios };
    validarSerie(tipoDe(ej), nueva);
    await tx.ejecutar(
      `update serie_local set tipo_serie = ?, peso_kg = ?, reps = ?, duracion_s = ?, distancia_m = ?, rpe = ?, rir = ? where id = ?`,
      [nueva.tipoSerie, nueva.pesoKg, nueva.reps, nueva.duracionS, nueva.distanciaM, nueva.rpe, nueva.rir, serieId],
    );
    await registrarCambio(tx, ctx, fila);
  });
}

export async function marcarSerie(ctx: Contexto, serieId: string, completada: boolean): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const { fila } = await seriePropia(tx, ctx, serieId);
    await tx.ejecutar("update serie_local set completada = ?, completada_en = ? where id = ?", [
      aEntero(completada),
      completada ? isoAhora(ctx) : null,
      serieId,
    ]);
    await registrarCambio(tx, ctx, fila);
  });
}

export async function quitarSerie(ctx: Contexto, serieId: string): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const { ej, fila } = await seriePropia(tx, ctx, serieId);
    // Si el servidor ya pudo recibirla, queda como tombstone para que la borre y no la reviva (SU-04).
    if (numero(fila, "version_enviada") > 0) await tx.ejecutar("update serie_local set borrada = 1 where id = ?", [serieId]);
    else await tx.ejecutar("delete from serie_local where id = ?", [serieId]);
    await renumerar(tx, texto(ej, "id"));
    await registrarCambio(tx, ctx, fila);
  });
}

/** Termina la sesión: pone el fin, la deja pendiente, la encola y actualiza "Anterior" (D5, D11). */
export async function terminar(ctx: Contexto, id: string, datos: CambiosEntrenamiento): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const fila = await editable(tx, ctx, id);
    if (texto(fila, "estado") !== "en_curso") throw new ErrorOffline("NO_EDITABLE");
    const inicio = texto(fila, "inicio");
    const ahora = isoAhora(ctx);
    const fin = ahora < inicio ? inicio : ahora;
    await tx.ejecutar(
      `update entrenamiento_local
          set fin = ?, titulo = ?, notas = ?, visible_entrenador = ?, estado = 'pendiente', actualizado_en = ?
        where id = ?`,
      [
        fin,
        datos.titulo === undefined ? texto(fila, "titulo") : tituloValido(datos.titulo),
        datos.notas === undefined ? textoONulo(fila, "notas") : textoLimitado(datos.notas, MAX_NOTAS_ENTRENAMIENTO),
        aEntero(datos.visibleEntrenador ?? numero(fila, "visible_entrenador") === 1),
        ahora,
        id,
      ],
    );
    await armarPedido(tx, ctx, id); // valida lo que se va a mandar: si no pasa, no se termina.
    await encolar(tx, ctx, id, numero(fila, "version"));
    await registrarAnteriorLocal(tx, ctx, await leerConConsultas(tx, ctx, id));
  });
}

/** Descarta la sesión en curso: se borra del teléfono y nunca se sincroniza (RN-EN-08). */
export async function descartar(ctx: Contexto, id: string): Promise<{ fotoLocal: string | null }> {
  return ctx.base.transaccion(async (tx) => {
    const fila = await filaPropia(tx, ctx, id);
    if (texto(fila, "estado") !== "en_curso") throw new ErrorOffline("NO_EDITABLE");
    await tx.ejecutar("delete from entrenamiento_local where id = ?", [id]);
    return { fotoLocal: textoONulo(fila, "foto_local") };
  });
}

/** Título, notas o visibilidad de un entrenamiento terminado (o en curso). */
export async function editarEntrenamiento(ctx: Contexto, id: string, cambios: CambiosEntrenamiento): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const fila = await editable(tx, ctx, id);
    await tx.ejecutar("update entrenamiento_local set titulo = ?, notas = ?, visible_entrenador = ? where id = ?", [
      cambios.titulo === undefined ? texto(fila, "titulo") : tituloValido(cambios.titulo),
      cambios.notas === undefined ? textoONulo(fila, "notas") : textoLimitado(cambios.notas, MAX_NOTAS_ENTRENAMIENTO),
      aEntero(cambios.visibleEntrenador ?? numero(fila, "visible_entrenador") === 1),
      id,
    ]);
    await registrarCambio(tx, ctx, fila);
  });
}

/** Borra un entrenamiento terminado: queda marcado y se manda el borrado al servidor. */
export async function borrarEntrenamiento(ctx: Contexto, id: string): Promise<void> {
  await ctx.base.transaccion(async (tx) => {
    const fila = await editable(tx, ctx, id);
    if (texto(fila, "estado") === "en_curso") throw new ErrorOffline("NO_EDITABLE");
    await tx.ejecutar("update entrenamiento_local set borrado = 1 where id = ?", [id]);
    await registrarCambio(tx, ctx, fila);
  });
}
