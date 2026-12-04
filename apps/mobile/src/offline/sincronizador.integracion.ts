import type { Database } from "@app/shared";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { baseDePrueba } from "./pruebas/base-de-prueba";
import { SIN_RED } from "./pruebas/servidor-falso";
import { crearServidorSupabase } from "./servidor-supabase";
import { editarSerie, empezar, leerEntrenamiento, marcarSerie, terminar } from "./sesion-local";
import { procesarCola, type Servidor } from "./sincronizador";
import { armarPedido } from "./armar-pedido";

// Este test usa su propio cliente; el de la app (con SecureStore) no hace falta.
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

/**
 * C-15 (tarea 8.3): el sincronizador contra la Supabase local real, sin mocks de la base (regla dura 8).
 * Se corre aparte, con la base levantada: `pnpm --filter mobile test:integracion`.
 * Usa la socia ficticia del seed (`supabase/seed.sql`).
 */

// Valores fijos de la Supabase local de desarrollo (no son secretos, ver lib/supabase.ts).
const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const EMAIL_SEED = "socio.centro@ejemplo.test";
const CONTRASENIA_SEED = "Desarrollo123!";
const CADENA_NORTE = "b0000000-0000-4000-8000-000000000001";
const BANCA = "f1000000-0000-4000-8000-000000000001";

jest.setTimeout(30_000);

describe("Sincronización contra la Supabase local", () => {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });

  afterAll(async () => {
    await cliente.auth.signOut();
  });

  it("se pierde la respuesta y el reintento no duplica: un entrenamiento con todas sus series", async () => {
    const { data, error } = await cliente.auth.signInWithPassword({ email: EMAIL_SEED, password: CONTRASENIA_SEED });
    if (error || !data.user) throw error ?? new Error("Sin usuario");

    const prueba = await baseDePrueba();
    const ctx = {
      base: prueba.base,
      usuarioId: data.user.id,
      gimnasioId: CADENA_NORTE,
      dispositivoId: `integracion-${randomUUID()}`,
      ahora: () => new Date(),
      nuevoId: randomUUID,
    };
    const id = await empezar(ctx, {
      titulo: "Integración C-15",
      ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: 3, pesoObjetivoKg: 40, repsObjetivo: 10 }],
    });
    for (const s of (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series) await marcarSerie(ctx, s.id, true);
    await terminar(ctx, id, {});

    // La primera respuesta se pierde después de que el servidor guardó.
    const real = crearServidorSupabase(cliente);
    let perder = true;
    const servidor: Servidor = {
      ...real,
      async sincronizar(pedido) {
        const r = await real.sincronizar(pedido);
        if (perder) {
          perder = false;
          throw SIN_RED;
        }
        return r;
      },
    };
    const opciones = { servidor, hayRed: async () => true };
    await procesarCola(ctx, opciones);
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("pendiente");
    await prueba.base.ejecutar("update outbox set proximo_intento = '2000-01-01T00:00:00.000Z'");
    await procesarCola(ctx, opciones);
    expect((await leerEntrenamiento(ctx, id)).estado).toBe("sincronizado");

    const entrenos = await cliente.from("entrenamiento").select("id, version").eq("id", id);
    expect(entrenos.data).toEqual([{ id, version: 1 }]);
    const series = await cliente
      .from("serie_registrada")
      .select("id, ejercicio_de_entrenamiento!inner(entrenamiento_id)")
      .eq("ejercicio_de_entrenamiento.entrenamiento_id", id);
    expect(series.data).toHaveLength(3);

    // Limpieza: se borra (borrado lógico) para no dejar historial de prueba en la socia del seed.
    const pedido = await prueba.base.transaccion((tx) => armarPedido(tx, ctx, id));
    await real.sincronizar({ ...pedido, version: 2, borrado: true });
  });

  // C-17 (tarea 5.3, RN-PR-02): los récords del resumen son los que confirma el servidor, y una serie de
  // calentamiento nunca es récord aunque pese más que cualquier marca anterior.
  it("un calentamiento más pesado que el récord no genera récord", async () => {
    const { data, error } = await cliente.auth.signInWithPassword({ email: EMAIL_SEED, password: CONTRASENIA_SEED });
    if (error || !data.user) throw error ?? new Error("Sin usuario");

    const prueba = await baseDePrueba();
    const ctx = {
      base: prueba.base,
      usuarioId: data.user.id,
      gimnasioId: CADENA_NORTE,
      dispositivoId: `integracion-${randomUUID()}`,
      ahora: () => new Date(),
      nuevoId: randomUUID,
    };
    const id = await empezar(ctx, {
      titulo: "Integración C-17",
      ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: 2, pesoObjetivoKg: 20, repsObjetivo: 1 }],
    });
    const [calentamiento, normal] = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series;
    await editarSerie(ctx, calentamiento!.id, { tipoSerie: "calentamiento", pesoKg: 500, reps: 1 });
    await marcarSerie(ctx, calentamiento!.id, true);
    await marcarSerie(ctx, normal!.id, true);
    await terminar(ctx, id, {});

    const real = crearServidorSupabase(cliente);
    await procesarCola(ctx, { servidor: real, hayRed: async () => true });
    const sincronizado = await leerEntrenamiento(ctx, id);
    expect(sincronizado.estado).toBe("sincronizado");
    expect(sincronizado.recordsNuevos.filter((r) => r.serieId === calentamiento!.id)).toEqual([]);
    expect(sincronizado.recordsNuevos.filter((r) => r.valor >= 500)).toEqual([]);

    const pedido = await prueba.base.transaccion((tx) => armarPedido(tx, ctx, id));
    await real.sincronizar({ ...pedido, version: 2, borrado: true });
  });
});
