import type { DetalleRutina } from "@/lib/rutinas";
import {
  ejerciciosSinConexion,
  guardarEjercicios,
  guardarRutina,
  planDeRutina,
  reemplazarRutinas,
  rutinaSinConexion,
  rutinasSinConexion,
} from "./cache-catalogo";
import { BANCA, contextoDePrueba, contextoNuevo, OTRO_USUARIO, PLANCHA } from "./pruebas/contexto-de-prueba";
import { empezar, leerEntrenamiento } from "./sesion-local";

const RUTINA = "r0000000-0000-4000-8000-000000000001";

const piernas = (id = RUTINA, nombre = "Piernas"): DetalleRutina => ({
  id,
  propietario: "entrenador",
  gimnasioId: "b0000000-0000-4000-8000-000000000001",
  usuarioId: null,
  carpetaId: null,
  nombre,
  notas: null,
  esPlantilla: false,
  origenRutinaId: null,
  origenPropietario: null,
  ejercicios: [
    {
      id: "x1",
      ejercicioId: BANCA,
      orden: 1,
      grupoSuperserie: null,
      seriesObjetivo: 3,
      pesoObjetivoKg: 80,
      repsObjetivo: 6,
      repsMin: null,
      repsMax: null,
      duracionObjetivoS: null,
      distanciaObjetivoM: null,
      descansoS: 150,
      notas: "Bajar lento",
      ejercicio: { id: BANCA, nombre: "Press de banca", tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: [], mediaPath: null, borrado: false },
    },
    {
      id: "x2",
      ejercicioId: PLANCHA,
      orden: 2,
      grupoSuperserie: null,
      seriesObjetivo: 2,
      pesoObjetivoKg: null,
      repsObjetivo: null,
      repsMin: null,
      repsMax: null,
      duracionObjetivoS: 60,
      distanciaObjetivoM: null,
      descansoS: null,
      notas: null,
      ejercicio: { id: PLANCHA, nombre: "Plancha", tipo: "duracion", musculoPrimario: "abdominales", musculosSecundarios: [], mediaPath: null, borrado: false },
    },
  ],
});

describe("Requirement: Rutinas y ejercicios disponibles sin conexión", () => {
  it("una rutina guardada con conexión se puede empezar sin conexión", async () => {
    const { ctx } = await contextoNuevo();
    await guardarRutina(ctx, piernas());
    const rutina = await rutinaSinConexion(ctx, RUTINA);
    expect(rutina?.nombre).toBe("Piernas");
    const id = await empezar(ctx, planDeRutina(rutina!));
    const e = await leerEntrenamiento(ctx, id);
    expect(e).toMatchObject({ titulo: "Piernas", rutinaId: RUTINA });
    expect(e.ejercicios.map((x) => [x.ejercicioId, x.tipoEjercicio, x.series.length, x.descansoS, x.nota])).toEqual([
      [BANCA, "peso_reps", 3, 150, "Bajar lento"],
      [PLANCHA, "duracion", 2, null, null],
    ]);
    expect(e.ejercicios[0]!.series[0]).toMatchObject({ pesoKg: 80, reps: 6 });
    expect(e.ejercicios[1]!.series[0]).toMatchObject({ duracionS: 60 });
  });

  it("guardar una rutina también guarda sus ejercicios; los borrados no entran al plan", async () => {
    const { ctx } = await contextoNuevo();
    const r = piernas();
    r.ejercicios[1]!.ejercicio.borrado = true;
    await guardarRutina(ctx, r);
    expect((await ejerciciosSinConexion(ctx)).map((e) => e.nombre)).toEqual(["Press de banca", "Plancha"]);
    expect(planDeRutina((await rutinaSinConexion(ctx, RUTINA))!).ejercicios?.map((e) => e.ejercicioId)).toEqual([BANCA]);
  });

  it("refrescar reemplaza la lista: una rutina que ya no está desaparece", async () => {
    const { ctx } = await contextoNuevo();
    await reemplazarRutinas(ctx, [piernas(), piernas("r0000000-0000-4000-8000-000000000002", "Torso")]);
    await reemplazarRutinas(ctx, [piernas("r0000000-0000-4000-8000-000000000002", "Torso")]);
    expect((await rutinasSinConexion(ctx)).map((r) => r.nombre)).toEqual(["Torso"]);
  });

  it("los ejercicios de la biblioteca se guardan para buscarlos sin red", async () => {
    const { ctx } = await contextoNuevo();
    await guardarEjercicios(ctx, [{ id: BANCA, nombre: "Press de banca", tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: [], mediaPath: null }]);
    expect(await ejerciciosSinConexion(ctx)).toEqual([
      { id: BANCA, nombre: "Press de banca", tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: [], mediaPath: null },
    ]);
  });

  it("C-17: guarda y lee los músculos secundarios", async () => {
    const { ctx } = await contextoNuevo();
    await guardarEjercicios(ctx, [
      { id: BANCA, nombre: "Press de banca", tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: ["triceps", "hombros"], mediaPath: null },
    ]);
    expect((await ejerciciosSinConexion(ctx))[0]?.musculosSecundarios).toEqual(["triceps", "hombros"]);
    const r = piernas();
    r.ejercicios[0]!.ejercicio.musculosSecundarios = ["triceps"];
    await guardarRutina(ctx, r);
    expect((await rutinaSinConexion(ctx, RUTINA))?.ejercicios[0]?.ejercicio.musculosSecundarios).toEqual(["triceps"]);
  });

  it("C-17: un ejercicio guardado antes, sin secundarios, se lee con la lista vacía", async () => {
    const { ctx } = await contextoNuevo();
    await ctx.base.ejecutar(
      `insert into cache_catalogo (usuario_id, gimnasio_id, tipo, id, datos, actualizado_en) values (?, ?, 'ejercicio', ?, ?, ?)`,
      [ctx.usuarioId, ctx.gimnasioId, BANCA, JSON.stringify({ id: BANCA, nombre: "Press de banca", tipo: "peso_reps", musculoPrimario: "pecho", mediaPath: null }), "2026-12-01T00:00:00.000Z"],
    );
    expect(await ejerciciosSinConexion(ctx)).toEqual([
      { id: BANCA, nombre: "Press de banca", tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: [], mediaPath: null },
    ]);
  });

  it("un dato guardado que no tiene la forma esperada se descarta", async () => {
    const { ctx } = await contextoNuevo();
    await guardarRutina(ctx, piernas());
    await ctx.base.ejecutar("update cache_catalogo set datos = '{\"id\": 1}' where tipo = 'rutina'");
    expect(await rutinaSinConexion(ctx, RUTINA)).toBeNull();
    expect(await rutinasSinConexion(ctx)).toEqual([]);
  });

  it("cada socio ve solo lo suyo", async () => {
    const { prueba, ctx } = await contextoNuevo();
    await guardarRutina(ctx, piernas());
    const otro = contextoDePrueba(prueba, { usuarioId: OTRO_USUARIO });
    expect(await rutinasSinConexion(otro)).toEqual([]);
  });
});
