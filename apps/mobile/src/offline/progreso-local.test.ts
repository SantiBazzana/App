import { contextoDePrueba, BANCA, contextoNuevo, OTRO_USUARIO, PLANCHA } from "./pruebas/contexto-de-prueba";
import { entrenamientosLocales, seriesLocalesDeEjercicio } from "./progreso-local";
import { borrarEntrenamiento, editarSerie, empezar, leerEntrenamiento, marcarSerie, terminar } from "./sesion-local";
import type { Contexto } from "./contexto";

async function entrenar(ctx: Contexto & { avanzar(ms: number): void }, titulo: string, series: { pesoKg: number; reps: number; marcada?: boolean }[]) {
  const id = await empezar(ctx, { titulo, ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: series.length }] });
  const creadas = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series;
  for (const [i, s] of series.entries()) {
    await editarSerie(ctx, creadas[i]!.id, { pesoKg: s.pesoKg, reps: s.reps });
    if (s.marcada !== false) await marcarSerie(ctx, creadas[i]!.id, true);
  }
  ctx.avanzar(45 * 60_000);
  await terminar(ctx, id, {});
  return id;
}

describe("Requirement: Progreso sin conexión (lo guardado en el teléfono)", () => {
  it("lista los entrenamientos terminados con volumen, reps y series por ejercicio", async () => {
    const { ctx } = await contextoNuevo();
    const id = await entrenar(ctx, "Empuje", [{ pesoKg: 60, reps: 10 }, { pesoKg: 60, reps: 8 }, { pesoKg: 50, reps: 10, marcada: false }]);

    const { entrenamientos, borrados } = await ctx.base.transaccion((tx) => entrenamientosLocales(tx, ctx));
    expect(borrados).toEqual([]);
    expect(entrenamientos).toEqual([
      expect.objectContaining({
        id,
        titulo: "Empuje",
        estado: "pendiente",
        duracionS: 2700,
        volumenKg: 1080,
        reps: 18,
        series: 2,
        ejercicios: [{ ejercicioId: BANCA, series: 2 }],
      }),
    ]);
  });

  it("no incluye la sesión en curso", async () => {
    const { ctx } = await contextoNuevo();
    await empezar(ctx, { titulo: "En curso", ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps" }] });
    const { entrenamientos } = await ctx.base.transaccion((tx) => entrenamientosLocales(tx, ctx));
    expect(entrenamientos).toEqual([]);
  });

  it("informa los borrados para no mostrarlos aunque el servidor todavía los tenga", async () => {
    const { ctx } = await contextoNuevo();
    const id = await entrenar(ctx, "Para borrar", [{ pesoKg: 60, reps: 10 }]);
    await borrarEntrenamiento(ctx, id);
    const { entrenamientos, borrados } = await ctx.base.transaccion((tx) => entrenamientosLocales(tx, ctx));
    expect(entrenamientos).toEqual([]);
    expect(borrados).toEqual([id]);
  });

  it("cada socio ve solo lo suyo en el mismo teléfono", async () => {
    const { prueba, ctx } = await contextoNuevo();
    await entrenar(ctx, "Mío", [{ pesoKg: 60, reps: 10 }]);
    const otro = contextoDePrueba(prueba, { usuarioId: OTRO_USUARIO, prefijo: "c1000000" });
    const { entrenamientos } = await otro.base.transaccion((tx) => entrenamientosLocales(tx, otro));
    expect(entrenamientos).toEqual([]);
  });

  it("devuelve las sesiones de un ejercicio con sus series que cuentan", async () => {
    const { ctx } = await contextoNuevo();
    const id = await entrenar(ctx, "Empuje", [{ pesoKg: 100, reps: 5 }, { pesoKg: 90, reps: 8, marcada: false }]);
    const sesiones = await ctx.base.transaccion((tx) => seriesLocalesDeEjercicio(tx, ctx, BANCA));
    expect(sesiones).toEqual([
      {
        entrenamientoId: id,
        inicio: "2026-12-03T18:00:00.000Z",
        tipo: "peso_reps",
        pesoCorporalKg: null,
        series: [expect.objectContaining({ pesoKg: 100, reps: 5, completada: true, tipoSerie: "normal" })],
      },
    ]);
    await expect(ctx.base.transaccion((tx) => seriesLocalesDeEjercicio(tx, ctx, PLANCHA))).resolves.toEqual([]);
  });
});
