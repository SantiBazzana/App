import { anteriorDe, cargarAnteriorDesdeServidor } from "./cache-anterior";
import { BANCA, contextoNuevo, SENTADILLA } from "./pruebas/contexto-de-prueba";
import { servidorFalso } from "./pruebas/servidor-falso";
import { editarSerie, empezar, leerEntrenamiento, marcarSerie, terminar } from "./sesion-local";

const fila = (ejercicioId: string, inicio: string, series: { pesoKg: number; reps: number }[]) => ({
  ejercicio_id: ejercicioId,
  entrenamiento_id: "e9000000-0000-4000-8000-000000000001",
  inicio,
  series: series.map((s, i) => ({ numero: i + 1, tipoSerie: "normal", duracionS: null, distanciaM: null, rpe: null, rir: null, ...s })),
});

describe("Requirement: Lo que hizo el socio la última vez", () => {
  it("después de entrenar sin red, la próxima sesión muestra y precarga lo anterior (RN-EN-02, RN-EN-03)", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, {
      titulo: "Torso",
      ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: 2, pesoObjetivoKg: 50, repsObjetivo: 10 }],
    });
    const [s1, s2] = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series;
    await editarSerie(ctx, s1!.id, { pesoKg: 60, reps: 8 });
    await editarSerie(ctx, s2!.id, { tipoSerie: "calentamiento" });
    await marcarSerie(ctx, s1!.id, true);
    await marcarSerie(ctx, s2!.id, true);
    await terminar(ctx, id, {});

    const anterior = await ctx.base.transaccion((tx) => anteriorDe(tx, ctx, BANCA));
    expect(anterior).toEqual([expect.objectContaining({ numero: 1, pesoKg: 60, reps: 8 })]);

    ctx.avanzar(24 * 3600_000);
    const otra = await empezar(ctx, {
      titulo: "Torso",
      ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: 2, pesoObjetivoKg: 50, repsObjetivo: 10 }],
    });
    const series = (await leerEntrenamiento(ctx, otra)).ejercicios[0]!.series;
    expect(series.map((s) => [s.pesoKg, s.reps])).toEqual([
      [60, 8], // lo de la última vez en la serie 1
      [50, 10], // sin anterior en la serie 2: el objetivo de la rutina
    ]);
  });

  it("las series sin completar no pisan lo anterior", async () => {
    const { ctx } = await contextoNuevo();
    const primera = await empezar(ctx, { titulo: "A", ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps", pesoObjetivoKg: 70, repsObjetivo: 5 }] });
    await marcarSerie(ctx, (await leerEntrenamiento(ctx, primera)).ejercicios[0]!.series[0]!.id, true);
    await terminar(ctx, primera, {});
    ctx.avanzar(3600_000);
    const segunda = await empezar(ctx, { titulo: "B", ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps" }] });
    await terminar(ctx, segunda, {});
    expect((await ctx.base.transaccion((tx) => anteriorDe(tx, ctx, BANCA)))[0]?.pesoKg).toBe(70);
  });

  it("teléfono nuevo: se llena desde el servidor", async () => {
    const { ctx } = await contextoNuevo();
    const servidor = servidorFalso();
    servidor.ultimas.push(fila(SENTADILLA, "2026-12-01T18:00:00+00:00", [{ pesoKg: 100, reps: 5 }]));
    await expect(cargarAnteriorDesdeServidor(ctx, servidor)).resolves.toBe(1);
    expect((await ctx.base.transaccion((tx) => anteriorDe(tx, ctx, SENTADILLA)))[0]).toMatchObject({ pesoKg: 100, reps: 5 });
  });

  it("gana la sesión más reciente: lo local de hoy no lo pisa lo del servidor de ayer", async () => {
    const { ctx } = await contextoNuevo({ inicio: "2026-12-03T18:00:00.000Z" });
    const id = await empezar(ctx, { titulo: "Hoy", ejercicios: [{ ejercicioId: SENTADILLA, tipoEjercicio: "peso_reps", pesoObjetivoKg: 110, repsObjetivo: 3 }] });
    await marcarSerie(ctx, (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!.id, true);
    await terminar(ctx, id, {});
    const servidor = servidorFalso();
    servidor.ultimas.push(fila(SENTADILLA, "2026-12-02T18:00:00+00:00", [{ pesoKg: 100, reps: 5 }]));
    await cargarAnteriorDesdeServidor(ctx, servidor);
    expect((await ctx.base.transaccion((tx) => anteriorDe(tx, ctx, SENTADILLA)))[0]?.pesoKg).toBe(110);
  });

  it("descarta las filas del servidor que no tienen la forma esperada", async () => {
    const { ctx } = await contextoNuevo();
    const servidor = servidorFalso();
    servidor.ultimas.push({ ejercicio_id: BANCA, inicio: "no es fecha", series: "x" }, fila(SENTADILLA, "2026-12-01T18:00:00+00:00", [{ pesoKg: 90, reps: 5 }]));
    await expect(cargarAnteriorDesdeServidor(ctx, servidor)).resolves.toBe(1);
    expect(await ctx.base.transaccion((tx) => anteriorDe(tx, ctx, BANCA))).toEqual([]);
  });
});
