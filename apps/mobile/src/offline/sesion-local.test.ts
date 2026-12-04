import { reabrir } from "./pruebas/base-de-prueba";
import { guardarAnterior } from "./cache-anterior";
import { BANCA, contextoDePrueba, contextoNuevo, OTRO_USUARIO, PLANCHA, SENTADILLA } from "./pruebas/contexto-de-prueba";
import {
  agregarEjercicio,
  agregarSerie,
  borrarEntrenamiento,
  descartar,
  editarEjercicio,
  editarEntrenamiento,
  editarSerie,
  empezar,
  leerEntrenamiento,
  marcarSerie,
  quitarEjercicio,
  quitarSerie,
  reemplazarEjercicio,
  reordenarEjercicios,
  sesionEnCurso,
  terminar,
  type EjercicioParaEmpezar,
} from "./sesion-local";
import { ErrorOffline } from "./contexto";

const banca: EjercicioParaEmpezar = {
  ejercicioId: BANCA,
  tipoEjercicio: "peso_reps",
  seriesObjetivo: 3,
  pesoObjetivoKg: 60,
  repsObjetivo: 8,
  descansoS: 120,
};
const sentadilla: EjercicioParaEmpezar = { ejercicioId: SENTADILLA, tipoEjercicio: "peso_reps", seriesObjetivo: 2, repsObjetivo: 5 };
const plancha: EjercicioParaEmpezar = { ejercicioId: PLANCHA, tipoEjercicio: "duracion", seriesObjetivo: 1, duracionObjetivoS: 45 };

const codigo = async (p: Promise<unknown>) => {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof ErrorOffline ? e.codigo : String(e);
  }
};

const filas = async (ctx: { base: { primero(sql: string): Promise<Record<string, unknown> | null> } }, tabla: string) =>
  (await ctx.base.primero(`select count(*) as n from ${tabla}`))?.n;

describe("Requirement: Sesión guardada en el teléfono en cada cambio", () => {
  it("empezar desde una rutina precarga las series con el objetivo (RN-EN-03)", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", rutinaId: "r0000000-0000-4000-8000-000000000001", ejercicios: [banca, plancha] });
    const e = await leerEntrenamiento(ctx, id);
    expect(e).toMatchObject({ titulo: "Torso", estado: "en_curso", fin: null, version: 1, inicio: "2026-12-03T18:00:00.000Z" });
    expect(e.ejercicios.map((x) => x.orden)).toEqual([1, 2]);
    expect(e.ejercicios[0]!.series).toHaveLength(3);
    expect(e.ejercicios[0]!.series[0]).toMatchObject({ numero: 1, pesoKg: 60, reps: 8, duracionS: null, completada: false });
    expect(e.ejercicios[0]!.descansoS).toBe(120);
    expect(e.ejercicios[1]!.series[0]).toMatchObject({ duracionS: 45, pesoKg: null, reps: null });
  });

  it("empezar vacío crea la sesión sin ejercicios", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Entrenamiento" });
    expect((await leerEntrenamiento(ctx, id)).ejercicios).toEqual([]);
    expect((await sesionEnCurso(ctx))?.id).toBe(id);
  });

  it("agregar, quitar y reordenar ejercicios y agrupar superseries", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Libre" });
    const a = await agregarEjercicio(ctx, id, banca);
    const b = await agregarEjercicio(ctx, id, sentadilla);
    const c = await agregarEjercicio(ctx, id, plancha);
    await reordenarEjercicios(ctx, id, [c, a, b]);
    await editarEjercicio(ctx, a, { grupoSuperserie: 1, nota: "Agarre cerrado" });
    await editarEjercicio(ctx, b, { grupoSuperserie: 1 });
    await quitarEjercicio(ctx, c);
    const e = await leerEntrenamiento(ctx, id);
    expect(e.ejercicios.map((x) => [x.id, x.orden, x.grupoSuperserie])).toEqual([
      [a, 1, 1],
      [b, 2, 1],
    ]);
    expect(e.ejercicios[0]!.nota).toBe("Agarre cerrado");
  });

  it("registrar, editar, marcar y quitar series; los números se reacomodan", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    let e = await leerEntrenamiento(ctx, id);
    const [s1, s2] = e.ejercicios[0]!.series;
    await editarSerie(ctx, s1!.id, { pesoKg: 62.5, reps: 10, rpe: 8 });
    await marcarSerie(ctx, s1!.id, true);
    await quitarSerie(ctx, s2!.id);
    const s4 = await agregarSerie(ctx, e.ejercicios[0]!.id);
    e = await leerEntrenamiento(ctx, id);
    const series = e.ejercicios[0]!.series;
    expect(series.map((s) => s.numero)).toEqual([1, 2, 3]);
    expect(series[0]).toMatchObject({ pesoKg: 62.5, reps: 10, rpe: 8, completada: true, completadaEn: "2026-12-03T18:00:00.000Z" });
    expect(series[2]).toMatchObject({ id: s4, pesoKg: 60, reps: 8, completada: false });
    // Sin sincronizar nunca: la serie quitada se borra de verdad.
    expect(await filas(ctx, "serie_local")).toBe(3);
    await marcarSerie(ctx, s1!.id, false);
    expect((await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!.completadaEn).toBeNull();
  });

  it("una serie con RPE y RIR juntos no se guarda y las anteriores quedan intactas", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    const s = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!;
    expect(await codigo(editarSerie(ctx, s.id, { rpe: 8, rir: 2 }))).toBe("DATOS_INVALIDOS");
    expect(await codigo(editarSerie(ctx, s.id, { duracionS: 30 }))).toBe("DATOS_INVALIDOS");
    expect(await codigo(editarSerie(ctx, s.id, { pesoKg: 1001 }))).toBe("DATOS_INVALIDOS");
    expect((await leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]).toMatchObject({ pesoKg: 60, reps: 8, rpe: null, rir: null });
  });

  it("respeta los límites de ejercicios y series", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Mucho", ejercicios: [{ ...banca, seriesObjetivo: 50 }] });
    const ej = (await leerEntrenamiento(ctx, id)).ejercicios[0]!;
    expect(await codigo(agregarSerie(ctx, ej.id))).toBe("LIMITE");
  });
});

describe("Requirement: Una sesión en curso por socio en el teléfono", () => {
  it("empezar con otra sesión en curso falla con SESION_EN_CURSO", async () => {
    const { ctx } = await contextoNuevo();
    await empezar(ctx, { titulo: "Una" });
    expect(await codigo(empezar(ctx, { titulo: "Otra" }))).toBe("SESION_EN_CURSO");
  });

  it("cada entrenamiento lleva el id del teléfono", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Una" });
    const fila = await ctx.base.primero("select dispositivo_id from entrenamiento_local where id = ?", [id]);
    expect(fila?.dispositivo_id).toBe(ctx.dispositivoId);
  });
});

describe("Requirement: Retomar o descartar la sesión después de un cierre", () => {
  it("cierre forzado a mitad de la sesión: se detecta con todas las series", async () => {
    const { prueba, ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca, sentadilla] });
    const e = await leerEntrenamiento(ctx, id);
    for (const ej of e.ejercicios) for (const s of ej.series) await marcarSerie(ctx, s.id, true);
    await agregarSerie(ctx, e.ejercicios[1]!.id);
    await agregarSerie(ctx, e.ejercicios[1]!.id);

    const despues = contextoDePrueba(await reabrir(prueba));
    const retomada = await sesionEnCurso(despues);
    expect(retomada?.id).toBe(id);
    expect(retomada!.ejercicios.flatMap((x) => x.series)).toHaveLength(7);
    expect(retomada!.ejercicios[0]!.series.every((s) => s.completada)).toBe(true);
  });

  it("descartar borra todo del teléfono y no deja nada para sincronizar (RN-EN-08)", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    await descartar(ctx, id);
    expect(await sesionEnCurso(ctx)).toBeNull();
    expect(await filas(ctx, "entrenamiento_local")).toBe(0);
    expect(await filas(ctx, "serie_local")).toBe(0);
    expect(await filas(ctx, "outbox")).toBe(0);
  });

  it("solo se descarta una sesión en curso", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso" });
    await terminar(ctx, id, {});
    expect(await codigo(descartar(ctx, id))).toBe("NO_EDITABLE");
  });
});

describe("Terminar y editar después", () => {
  it("terminar pone el fin, deja el entrenamiento pendiente y lo encola en la versión 1", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    ctx.avanzar(65 * 60 * 1000);
    await terminar(ctx, id, { titulo: "Torso pesado", notas: "Bien", visibleEntrenador: true });
    const e = await leerEntrenamiento(ctx, id);
    expect(e).toMatchObject({ estado: "pendiente", fin: "2026-12-03T19:05:00.000Z", titulo: "Torso pesado", visibleEntrenador: true, version: 1 });
    expect(await ctx.base.primero("select version from outbox where entrenamiento_id = ?", [id])).toEqual({ version: 1 });
    expect(await sesionEnCurso(ctx)).toBeNull();
  });

  it("editar uno todavía pendiente no sube la versión", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    await terminar(ctx, id, {});
    await editarEntrenamiento(ctx, id, { titulo: "Otro título" });
    expect((await leerEntrenamiento(ctx, id)).version).toBe(1);
  });

  it("editar uno ya sincronizado sube la versión, lo vuelve a encolar y deja tombstones de las series", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    await terminar(ctx, id, {});
    await ctx.base.ejecutar("update entrenamiento_local set estado = 'sincronizado', version_enviada = 1, version_sincronizada = 1 where id = ?", [id]);
    await ctx.base.ejecutar("delete from outbox");
    const s = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series;
    await editarSerie(ctx, s[0]!.id, { pesoKg: 65 });
    await quitarSerie(ctx, s[2]!.id);
    const e = await leerEntrenamiento(ctx, id);
    expect(e).toMatchObject({ version: 2, estado: "pendiente" });
    expect(e.ejercicios[0]!.series).toHaveLength(2);
    expect(await ctx.base.primero("select borrada from serie_local where id = ?", [s[2]!.id])).toEqual({ borrada: 1 });
    expect(await ctx.base.primero("select version from outbox where entrenamiento_id = ?", [id])).toEqual({ version: 2 });
  });

  it("borrar un terminado lo marca borrado y lo encola", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso" });
    await terminar(ctx, id, {});
    await borrarEntrenamiento(ctx, id);
    expect((await leerEntrenamiento(ctx, id)).borrado).toBe(true);
    expect(await filas(ctx, "outbox")).toBe(1);
  });
});

describe("Requirement: Socios separados en el mismo teléfono", () => {
  it("otro socio no ve ni puede tocar la sesión", async () => {
    const { prueba, ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "De A" });
    const otro = contextoDePrueba(prueba, { usuarioId: OTRO_USUARIO, prefijo: "c9000000" });
    expect(await sesionEnCurso(otro)).toBeNull();
    expect(await codigo(leerEntrenamiento(otro, id))).toBe("NO_ENCONTRADO");
    expect(await codigo(descartar(otro, id))).toBe("NO_ENCONTRADO");
    await expect(empezar(otro, { titulo: "De B" })).resolves.toEqual(expect.any(String));
  });
});

describe("Reemplazar un ejercicio (C-16, D10)", () => {
  it("conserva posición, descanso, nota y superserie y deja las series del nuevo con lo de su última vez o vacías", async () => {
    const { ctx } = await contextoNuevo();
    await ctx.base.transaccion((tx) =>
      guardarAnterior(tx, ctx, SENTADILLA, "e0000000-0000-4000-8000-000000000009", "2026-12-01T10:00:00.000Z", [
        { numero: 1, tipoSerie: "normal", pesoKg: 100, reps: 5, duracionS: null, distanciaM: null, rpe: null, rir: null },
      ]),
    );
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [plancha, { ...banca, nota: "Agarre cerrado", grupoSuperserie: 2 }] });
    const viejo = (await leerEntrenamiento(ctx, id)).ejercicios[1]!;
    await marcarSerie(ctx, viejo.series[0]!.id, true);

    await reemplazarEjercicio(ctx, viejo.id, { ejercicioId: SENTADILLA, tipoEjercicio: "peso_reps" });

    const e = await leerEntrenamiento(ctx, id);
    expect(e.ejercicios).toHaveLength(2);
    const nuevo = e.ejercicios[1]!;
    expect(nuevo).toMatchObject({ id: viejo.id, ejercicioId: SENTADILLA, orden: 2, descansoS: 120, nota: "Agarre cerrado", grupoSuperserie: 2 });
    expect(nuevo.series.map((s) => [s.numero, s.pesoKg, s.reps, s.completada])).toEqual([
      [1, 100, 5, false],
      [2, null, null, false],
      [3, null, null, false],
    ]);
    expect(await ctx.base.primero("select count(*) as n from serie_local where ejercicio_local_id = ?", [viejo.id])).toEqual({ n: 3 });
  });

  it("con otro tipo de ejercicio las series quedan solo con sus campos; sin tipo no se reemplaza", async () => {
    const { ctx } = await contextoNuevo();
    const id = await empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    const ej = (await leerEntrenamiento(ctx, id)).ejercicios[0]!;
    await reemplazarEjercicio(ctx, ej.id, { ejercicioId: PLANCHA, tipoEjercicio: "duracion" });
    const series = (await leerEntrenamiento(ctx, id)).ejercicios[0]!.series;
    expect(series.every((s) => s.pesoKg == null && s.reps == null && s.duracionS == null)).toBe(true);
    expect(
      await codigo(reemplazarEjercicio(ctx, ej.id, { ejercicioId: BANCA, tipoEjercicio: "no_existe" as never })),
    ).toBe("DATOS_INVALIDOS");
  });
});
