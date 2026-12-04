import { armarPedido } from "./armar-pedido";
import { BANCA, CADENA, contextoNuevo, DISPOSITIVO, PLANCHA } from "./pruebas/contexto-de-prueba";
import { empezar, leerEntrenamiento, marcarSerie, quitarSerie, terminar } from "./sesion-local";

describe("Pedido de sincronización desde las filas locales (D7)", () => {
  it("arma el entrenamiento completo, válido para sync_entrenamiento", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, {
      titulo: "Torso",
      pesoCorporalKg: 80,
      ejercicios: [
        { ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: 2, pesoObjetivoKg: 60, repsObjetivo: 8 },
        { ejercicioId: PLANCHA, tipoEjercicio: "duracion", duracionObjetivoS: 45 },
      ],
    });
    const s = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!;
    await marcarSerie(ctx, s.id, true);
    ctx.avanzar(60_000);
    await terminar(ctx, id, {});

    const pedido = await ctx.base.transaccion((tx) => armarPedido(tx, ctx, id));
    expect(pedido).toMatchObject({
      id,
      gimnasioId: CADENA,
      version: 1,
      dispositivoId: DISPOSITIVO,
      titulo: "Torso",
      inicio: "2026-12-03T18:00:00.000Z",
      fin: "2026-12-03T18:01:00.000Z",
      pesoCorporalKg: 80,
      visibleEntrenador: false,
      borrado: false,
    });
    expect(pedido.ejercicios.map((e) => [e.orden, e.tipoEjercicio, e.series.length])).toEqual([
      [1, "peso_reps", 2],
      [2, "duracion", 1],
    ]);
    expect(pedido.ejercicios[0]!.series[0]).toMatchObject({ pesoKg: 60, reps: 8, completada: true, borrada: false });
  });

  it("incluye las series quitadas después de mandar, marcadas como borradas", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, {
      titulo: "Torso",
      ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: 2, repsObjetivo: 8 }],
    });
    await terminar(ctx, id, {});
    await ctx.base.ejecutar("update entrenamiento_local set version_enviada = 1 where id = ?", [id]);
    const [s1] = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series;
    await quitarSerie(ctx, s1!.id);

    const pedido = await ctx.base.transaccion((tx) => armarPedido(tx, ctx, id));
    expect(pedido.version).toBe(2);
    const series = pedido.ejercicios[0]!.series;
    expect(series.find((x) => x.id === s1!.id)?.borrada).toBe(true);
    expect(series.filter((x) => !x.borrada)).toHaveLength(1);
  });
});
