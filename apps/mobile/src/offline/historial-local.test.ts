import { combinarHistorial, seriesLocalesParaExportar, type FilaDeExportacion } from "./historial-local";
import { BANCA, contextoDePrueba, contextoNuevo, OTRO_USUARIO, PLANCHA } from "./pruebas/contexto-de-prueba";
import { borrarEntrenamiento, editarSerie, empezar, leerEntrenamiento, marcarSerie, terminar } from "./sesion-local";
import type { Contexto } from "./contexto";

const NOMBRES = new Map([[BANCA, "Press de banca"]]);

async function entrenar(
  ctx: Contexto & { avanzar(ms: number): void },
  titulo: string,
  series: { pesoKg: number; reps: number; marcada?: boolean; tipoSerie?: "calentamiento" | "normal" }[],
) {
  const id = await empezar(ctx, {
    titulo,
    ejercicios: [
      { ejercicioId: BANCA, tipoEjercicio: "peso_reps", seriesObjetivo: series.length },
      { ejercicioId: PLANCHA, tipoEjercicio: "duracion", seriesObjetivo: 1 },
    ],
  });
  const [banca, plancha] = (await leerEntrenamiento(ctx, id)).ejercicios;
  for (const [i, s] of series.entries()) {
    await editarSerie(ctx, banca!.series[i]!.id, { pesoKg: s.pesoKg, reps: s.reps, tipoSerie: s.tipoSerie ?? "normal" });
    if (s.marcada !== false) await marcarSerie(ctx, banca!.series[i]!.id, true);
  }
  await editarSerie(ctx, plancha!.series[0]!.id, { duracionS: 45 });
  await marcarSerie(ctx, plancha!.series[0]!.id, true);
  ctx.avanzar(45 * 60_000);
  await terminar(ctx, id, {});
  return id;
}

describe("seriesLocalesParaExportar", () => {
  it("devuelve una fila por serie completada, con calentamiento y en orden", async () => {
    const { ctx } = await contextoNuevo();
    const id = await entrenar(ctx, "Torso", [
      { pesoKg: 40, reps: 12, tipoSerie: "calentamiento" },
      { pesoKg: 60, reps: 10 },
      { pesoKg: 60, reps: 6, marcada: false },
    ]);

    const local = await ctx.base.transaccion((tx) => seriesLocalesParaExportar(tx, ctx, NOMBRES));
    expect(local.borrados).toEqual([]);
    expect(local.pendientes).toEqual([id]);
    expect(local.filas).toEqual([
      expect.objectContaining({ entrenamientoId: id, titulo: "Torso", ejercicioNombre: "Press de banca", numero: 1, tipoSerie: "calentamiento", pesoKg: 40, reps: 12 }),
      expect.objectContaining({ entrenamientoId: id, ejercicioNombre: "Press de banca", numero: 2, tipoSerie: "normal", pesoKg: 60, reps: 10 }),
      expect.objectContaining({ entrenamientoId: id, tipoEjercicio: "duracion", numero: 1, duracionS: 45, pesoKg: null }),
    ]);
  });

  it("deja vacío el nombre que no está en el caché", async () => {
    const { ctx } = await contextoNuevo();
    await entrenar(ctx, "Torso", [{ pesoKg: 60, reps: 10 }]);
    const { filas } = await ctx.base.transaccion((tx) => seriesLocalesParaExportar(tx, ctx, NOMBRES));
    expect(filas.find((f) => f.tipoEjercicio === "duracion")?.ejercicioNombre).toBeNull();
  });

  it("no incluye la sesión en curso ni lo de otro socio, e informa los borrados", async () => {
    const { prueba, ctx } = await contextoNuevo();
    const borrado = await entrenar(ctx, "Borrado", [{ pesoKg: 60, reps: 10 }]);
    await borrarEntrenamiento(ctx, borrado);
    await empezar(ctx, { titulo: "En curso", ejercicios: [{ ejercicioId: BANCA, tipoEjercicio: "peso_reps" }] });

    const local = await ctx.base.transaccion((tx) => seriesLocalesParaExportar(tx, ctx, NOMBRES));
    expect(local.filas).toEqual([]);
    expect(local.borrados).toEqual([borrado]);
    expect(local.pendientes).toEqual([]);

    const otro = contextoDePrueba(prueba, { usuarioId: OTRO_USUARIO, prefijo: "c1000000" });
    await expect(otro.base.transaccion((tx) => seriesLocalesParaExportar(tx, otro, NOMBRES))).resolves.toEqual({
      filas: [],
      borrados: [],
      pendientes: [],
    });
  });
});

const fila = (entrenamientoId: string, inicio: string, numero: number, pesoKg = 60): FilaDeExportacion => ({
  entrenamientoId,
  inicio,
  titulo: "Torso",
  ejercicioNombre: "Press de banca",
  tipoEjercicio: "peso_reps",
  numero,
  tipoSerie: "normal",
  pesoKg,
  reps: 10,
  duracionS: null,
  distanciaM: null,
  rpe: null,
  rir: null,
});

describe("combinarHistorial", () => {
  const A = "2026-12-01T12:00:00Z";
  const B = "2026-12-03T12:00:00Z";
  const C = "2026-12-05T12:00:00Z";

  it("lo pendiente del teléfono reemplaza todas las series del servidor de ese entrenamiento", () => {
    const servidor = [fila("a", A, 1), fila("b", B, 1, 50), fila("b", B, 2, 50)];
    const locales = { filas: [fila("b", B, 1, 70)], borrados: [], pendientes: ["b"] };
    expect(combinarHistorial(servidor, locales)).toEqual([fila("a", A, 1), fila("b", B, 1, 70)]);
  });

  it("lo borrado en el teléfono no entra aunque el servidor lo tenga", () => {
    const servidor = [fila("a", A, 1), fila("b", B, 1)];
    expect(combinarHistorial(servidor, { filas: [], borrados: ["b"], pendientes: [] })).toEqual([fila("a", A, 1)]);
  });

  it("lo que solo está en el teléfono se agrega en orden; lo sincronizado no se duplica", () => {
    const servidor = [fila("a", A, 1), fila("c", C, 1)];
    const locales = { filas: [fila("a", A, 1, 99), fila("b", B, 1), fila("b", B, 2)], borrados: [], pendientes: [] };
    expect(combinarHistorial(servidor, locales)).toEqual([fila("a", A, 1), fila("b", B, 1), fila("b", B, 2), fila("c", C, 1)]);
  });
});
