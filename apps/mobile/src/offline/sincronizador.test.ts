import { reabrir } from "./pruebas/base-de-prueba";
import {
  BANCA,
  contextoDePrueba,
  contextoNuevo,
  OTRO_USUARIO,
  SENTADILLA,
  type ContextoDePrueba,
} from "./pruebas/contexto-de-prueba";
import { servidorFalso, SIN_RED, type ServidorFalso } from "./pruebas/servidor-falso";
import { editarSerie, empezar, leerEntrenamiento, marcarSerie, quitarSerie, terminar } from "./sesion-local";
import {
  ESPERA_MAXIMA_MS,
  ESPERA_SUSPENDIDA_MS,
  esperaDeReintento,
  estadoSincronizacion,
  hayPendientes,
  procesarCola,
  reintentar,
} from "./sincronizador";

const MIN = 60_000;

/** Entrena 3 ejercicios con 12 series marcadas y termina. */
async function entrenarYTerminar(ctx: ContextoDePrueba, titulo = "Torso") {
  const id = await empezar(ctx, {
    titulo,
    ejercicios: [
      { ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: 4, pesoObjetivoKg: 60, repsObjetivo: 8 },
      { ejercicioId: SENTADILLA, tipoEjercicio: "peso_reps", seriesObjetivo: 4, pesoObjetivoKg: 100, repsObjetivo: 5 },
      { ejercicioId: "f1000000-0000-4000-8000-000000000003", tipoEjercicio: "reps_peso_corporal", seriesObjetivo: 4, repsObjetivo: 12 },
    ],
  });
  for (const ej of (await leerEntrenamiento(ctx, id)).ejercicios) {
    for (const s of ej.series) {
      ctx.avanzar(MIN);
      await marcarSerie(ctx, s.id, true);
    }
  }
  await terminar(ctx, id, {});
  return id;
}

const conRed = (red: { hay: boolean }) => ({ hayRed: async () => red.hay, azar: () => 0.5 });

async function preparar() {
  const { prueba, ctx } = await contextoNuevo();
  const servidor = servidorFalso();
  const red = { hay: true };
  const sync = (c: ContextoDePrueba = ctx, s: ServidorFalso = servidor) => procesarCola(c, { servidor: s, ...conRed(red) });
  return { prueba, ctx, servidor, red, sync };
}

const seriesEnServidor = (s: ServidorFalso, id: string) =>
  s.guardados.get(id)!.ejercicios.flatMap((e) => e.series.filter((x) => !x.borrada));

describe("Requirement: Sincronización con reintentos sin duplicados", () => {
  it("modo avión completo: queda pendiente y al volver la red se manda una vez", async () => {
    const { ctx, servidor, red, sync } = await preparar();
    red.hay = false;
    const id = await entrenarYTerminar(ctx);
    await sync();
    expect(servidor.llamadas).toHaveLength(0);
    expect(await ctx.base.primero("select intentos from outbox")).toEqual({ intentos: 0 });
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("pendiente");

    red.hay = true;
    const r = await sync();
    expect(r.enviados).toBe(1);
    expect(servidor.llamadas).toHaveLength(1);
    expect(seriesEnServidor(servidor, id)).toHaveLength(12);
    expect(await leerEntrenamiento(ctx, id)).toMatchObject({ estado: "sincronizado", versionSincronizada: 1 });
    expect(await ctx.base.primero("select count(*) as n from outbox")).toEqual({ n: 0 });
  });

  it("guarda los récords nuevos que informa el servidor", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    const serie = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!;
    servidor.records.set(id, [{ ejercicioId: BANCA, tipoRecord: "mayor_peso", valor: 60, serieId: serie.id }]);
    await sync();
    expect((await leerEntrenamiento(ctx, id)).recordsNuevos).toEqual([
      { ejercicioId: BANCA, tipoRecord: "mayor_peso", valor: 60, serieId: serie.id },
    ]);
  });

  it("guarda los logros nuevos que informa el servidor", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    servidor.logros.set(id, ["primer_entrenamiento"]);
    await sync();
    expect((await leerEntrenamiento(ctx, id)).logrosNuevos).toEqual(["primer_entrenamiento"]);
  });

  it("se pierde la respuesta: el reintento no duplica y quedan todas las series", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    servidor.perderRespuesta();
    await sync();
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("pendiente");
    ctx.avanzar(ESPERA_MAXIMA_MS);
    await sync();
    expect(servidor.llamadas.map((p) => p.version)).toEqual([1, 1]);
    expect(servidor.guardados.size).toBe(1);
    expect(seriesEnServidor(servidor, id)).toHaveLength(12);
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("sincronizado");
  });

  it("la espera entre reintentos crece y no pasa de 15 minutos", async () => {
    expect([0, 1, 2, 3].map((n) => esperaDeReintento(n, () => 0.5))).toEqual([5_000, 10_000, 20_000, 40_000]);
    expect(esperaDeReintento(20, () => 0.5)).toBe(ESPERA_MAXIMA_MS);
    expect(ESPERA_MAXIMA_MS).toBe(15 * MIN);
    // ±20 % de variación al azar, sin pasar el tope.
    expect(esperaDeReintento(0, () => 0)).toBe(4_000);
    expect(esperaDeReintento(0, () => 1)).toBe(6_000);
    expect(esperaDeReintento(20, () => 1)).toBe(ESPERA_MAXIMA_MS);
  });

  it("un error de red suma un intento y respeta la espera", async () => {
    const { ctx, servidor, sync } = await preparar();
    await entrenarYTerminar(ctx);
    servidor.fallarCon(SIN_RED, { code: "500", message: "Internal Server Error" });
    const r1 = await sync();
    expect(r1.proximoIntento).toBe(new Date(ctx.ahora().getTime() + 5_000).toISOString());
    await sync(); // todavía no venció la espera: no llama
    expect(servidor.llamadas).toHaveLength(1);
    ctx.avanzar(5_000);
    await sync();
    expect(await ctx.base.primero("select intentos, ultimo_error from outbox")).toEqual({ intentos: 2, ultimo_error: "DESCONOCIDO" });
    ctx.avanzar(10_000);
    await sync();
    expect(servidor.guardados.size).toBe(1);
  });

  it("editar uno sincronizado lo manda de nuevo con la versión 2", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    await sync();
    const s = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series;
    await editarSerie(ctx, s[0]!.id, { pesoKg: 62.5 });
    await quitarSerie(ctx, s[1]!.id);
    await sync();
    expect(servidor.llamadas.map((p) => p.version)).toEqual([1, 2]);
    expect(servidor.guardados.get(id)!.version).toBe(2);
    expect(seriesEnServidor(servidor, id)).toHaveLength(11);
    expect(await leerEntrenamiento(ctx, id)).toMatchObject({ estado: "sincronizado", version: 2, versionSincronizada: 2 });
  });

  it("un cambio mientras se manda sale en una versión nueva y no se pierde", async () => {
    const { ctx, servidor, red } = await preparar();
    const id = await entrenarYTerminar(ctx);
    const serie = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!;
    // El servidor "tarda": mientras responde, el socio corrige una serie.
    const lento = {
      ...servidor,
      sincronizar: async (p: Parameters<ServidorFalso["sincronizar"]>[0]) => {
        const r = await servidor.sincronizar(p);
        if (p.version === 1) await editarSerie(ctx, serie.id, { reps: 9 });
        return r;
      },
    };
    await procesarCola(ctx, { servidor: lento, ...conRed(red) });
    expect(await leerEntrenamiento(ctx, id)).toMatchObject({ estado: "pendiente", version: 2, versionSincronizada: 1 });
    await procesarCola(ctx, { servidor, ...conRed(red) });
    expect(servidor.guardados.get(id)!.ejercicios[0]!.series[0]!.reps).toBe(9);
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("sincronizado");
  });

  it("un pendiente que falla no frena a los demás", async () => {
    const { ctx, servidor, sync } = await preparar();
    const a = await entrenarYTerminar(ctx, "A");
    ctx.avanzar(MIN);
    const b = await entrenarYTerminar(ctx, "B");
    servidor.fallarCon(SIN_RED);
    await sync();
    expect((await leerEntrenamiento(ctx, a)).estado).toBe("pendiente");
    expect((await leerEntrenamiento(ctx, b)).estado).toBe("sincronizado");
  });

  it("dos llamadas a la vez procesan la cola una sola vez", async () => {
    const { ctx, servidor, sync } = await preparar();
    await entrenarYTerminar(ctx);
    await Promise.all([sync(), sync(), sync()]);
    expect(servidor.llamadas).toHaveLength(1);
  });

  it("después de un cierre forzado, la cola sigue ahí", async () => {
    const { prueba, ctx, servidor, red } = await preparar();
    red.hay = false;
    const id = await entrenarYTerminar(ctx);
    const despues = contextoDePrueba(await reabrir(prueba), { inicio: ctx.ahora().toISOString() });
    red.hay = true;
    await procesarCola(despues, { servidor, ...conRed(red) });
    expect(seriesEnServidor(servidor, id)).toHaveLength(12);
  });
});

describe("Requirement: Ninguna serie se pierde", () => {
  it("un rechazo definitivo deja el entrenamiento rechazado, con sus series, y no se reintenta solo", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    servidor.fallarCon({ code: "P0001", message: "EJERCICIO_NO_PERMITIDO" });
    await sync();
    const e = await leerEntrenamiento(ctx, id);
    expect(e).toMatchObject({ estado: "rechazado", errorCodigo: "EJERCICIO_NO_PERMITIDO" });
    expect(e.ejercicios.flatMap((x) => x.series)).toHaveLength(12);
    ctx.avanzar(ESPERA_SUSPENDIDA_MS);
    await sync();
    expect(servidor.llamadas).toHaveLength(1);
    expect(await estadoSincronizacion(ctx)).toEqual({ pendientes: 0, rechazados: 1 });
  });

  it("reintentar un rechazado lo vuelve a la cola", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    servidor.fallarCon({ code: "P0001", message: "DATOS_INVALIDOS" });
    await sync();
    await reintentar(ctx, id);
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("pendiente");
    await sync();
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("sincronizado");
  });

  it("un error de datos de Postgres también es definitivo", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    servidor.fallarCon({ code: "23514", message: "new row violates check constraint" });
    await sync();
    expect((await leerEntrenamiento(ctx, id)).errorCodigo).toBe("DATOS_INVALIDOS");
  });

  it("cadena suspendida: sigue pendiente y espera una hora", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    servidor.fallarCon({ code: "P0001", message: "CADENA_SUSPENDIDA" });
    const r = await sync();
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("pendiente");
    expect(r.proximoIntento).toBe(new Date(ctx.ahora().getTime() + ESPERA_SUSPENDIDA_MS).toISOString());
  });
});

describe("Requirement: Conflicto con otro dispositivo", () => {
  it("si el servidor tiene una versión mayor, el teléfono adopta la del servidor", async () => {
    const { ctx, servidor, sync } = await preparar();
    const id = await entrenarYTerminar(ctx);
    await sync();
    servidor.editarDesdeOtroDispositivo(id, (e) => ({ ...e, version: 3, titulo: "Editado en la tablet" }));
    const serie = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!;
    await editarSerie(ctx, serie.id, { reps: 7 }); // versión 2 en el teléfono
    await sync();
    const e = await leerEntrenamiento(ctx, id);
    expect(e).toMatchObject({ titulo: "Editado en la tablet", version: 3, versionSincronizada: 3, estado: "sincronizado" });
    expect(e.ejercicios.flatMap((x) => x.series)).toHaveLength(12);
    expect(e.ejercicios[0]!.tipoEjercicio).toBe("peso_reps");
    expect(e.inicio).toBe("2026-12-03T18:00:00.000Z");
  });
});

describe("Requirement: Socios separados en el mismo teléfono", () => {
  it("solo se manda lo del socio con sesión; lo del otro espera a que vuelva", async () => {
    const { prueba, ctx, servidor, red } = await preparar();
    red.hay = false;
    const deA = await entrenarYTerminar(ctx);
    const b = contextoDePrueba(prueba, { usuarioId: OTRO_USUARIO, prefijo: "c9000000" });
    red.hay = true;
    await procesarCola(b, { servidor, ...conRed(red) });
    expect(servidor.llamadas).toHaveLength(0);
    expect(await hayPendientes(ctx.base, ctx.usuarioId)).toBe(true);
    expect(await hayPendientes(ctx.base, OTRO_USUARIO)).toBe(false);
    await procesarCola(ctx, { servidor, ...conRed(red) });
    expect(servidor.guardados.has(deA)).toBe(true);
  });
});
