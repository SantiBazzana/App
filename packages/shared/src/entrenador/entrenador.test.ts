import { describe, expect, it } from "vitest";
import {
  comentarioNuevoSchema,
  comentarioTextoSchema,
  comentariosDeEntrenamientoDesdeServidor,
  ejerciciosVisiblesDesdeServidor,
  entrenamientosVisiblesDesdeServidor,
  MAX_COMENTARIO,
  misComentariosDesdeServidor,
  noLeidosDesdeServidor,
  progresoDeEjercicio,
  resumenSocioDesdeServidor,
  sesionesVisiblesDesdeServidor,
  sociosVisiblesDesdeServidor,
} from "./index";

const ENTRENO = "e4000000-0000-4000-8000-000000000001";

describe("texto del comentario", () => {
  it("recorta los espacios y acepta hasta 1000 caracteres", () => {
    expect(comentarioTextoSchema.parse("  Bajá el peso  ")).toBe("Bajá el peso");
    expect(comentarioTextoSchema.parse("a".repeat(MAX_COMENTARIO))).toHaveLength(1000);
  });

  it("rechaza un comentario vacío o de más de 1000 caracteres", () => {
    expect(comentarioTextoSchema.safeParse("   ").success).toBe(false);
    expect(comentarioTextoSchema.safeParse("a".repeat(1001)).success).toBe(false);
    // Los espacios de los bordes no cuentan para el máximo.
    expect(comentarioTextoSchema.safeParse(` ${"a".repeat(1000)} `).success).toBe(true);
  });

  it("un comentario nuevo necesita el id del entrenamiento", () => {
    expect(comentarioNuevoSchema.parse({ entrenamientoId: ENTRENO, texto: " Bien " })).toEqual({ entrenamientoId: ENTRENO, texto: "Bien" });
    expect(comentarioNuevoSchema.safeParse({ entrenamientoId: "no", texto: "Bien" }).success).toBe(false);
  });
});

describe("filas del servidor", () => {
  it("socios visibles: el último entrenamiento puede faltar", () => {
    expect(
      sociosVisiblesDesdeServidor([
        { usuario_id: "u1", nombre: "Santiago", apellido: "Pérez", sedes: ["s1"], ultimo_entrenamiento: "2026-12-08T10:00:00+00:00", entrenamientos_4_semanas: 3 },
        { usuario_id: "u2", nombre: null, apellido: null, sedes: [], ultimo_entrenamiento: null, entrenamientos_4_semanas: 0 },
      ]),
    ).toEqual([
      { usuarioId: "u1", nombre: "Santiago", apellido: "Pérez", sedes: ["s1"], ultimoEntrenamiento: "2026-12-08T10:00:00+00:00", entrenamientos4Semanas: 3 },
      { usuarioId: "u2", nombre: null, apellido: null, sedes: [], ultimoEntrenamiento: null, entrenamientos4Semanas: 0 },
    ]);
  });

  it("resumen: los números de Postgres llegan como texto o número", () => {
    expect(
      resumenSocioDesdeServidor([{ total_visibles: "4", ultimo: null, recientes: [{ inicio: "2026-12-01T10:00:00Z", volumenKg: "1500.50" }] }]),
    ).toEqual({ totalVisibles: 4, ultimo: null, recientes: [{ inicio: "2026-12-01T10:00:00Z", volumenKg: 1500.5 }] });
    expect(resumenSocioDesdeServidor([])).toEqual({ totalVisibles: 0, ultimo: null, recientes: [] });
  });

  it("entrenamientos visibles", () => {
    expect(
      entrenamientosVisiblesDesdeServidor([
        { id: ENTRENO, titulo: "Piernas", inicio: "a", fin: "b", duracion_s: 3600, volumen_kg: "6840.00", series_total: 18, comentarios: 2 },
      ]),
    ).toEqual([{ id: ENTRENO, titulo: "Piernas", inicio: "a", fin: "b", duracionS: 3600, volumenKg: 6840, seriesTotal: 18, comentarios: 2 }]);
  });

  it("ejercicios visibles y sus sesiones", () => {
    expect(ejerciciosVisiblesDesdeServidor([{ ejercicio_id: "x", nombre: "Banca", tipo: "peso_reps", sesiones: 5, ultima: "c" }])).toEqual([
      { ejercicioId: "x", nombre: "Banca", tipo: "peso_reps", sesiones: 5, ultima: "c" },
    ]);
    expect(
      sesionesVisiblesDesdeServidor([
        { entrenamiento_id: ENTRENO, inicio: "a", tipo_ejercicio: "peso_reps", peso_corporal_kg: null, series: [{ tipoSerie: "normal", pesoKg: 100, reps: 5, duracionS: null, distanciaM: null }] },
      ]),
    ).toEqual([
      { entrenamientoId: ENTRENO, inicio: "a", tipo: "peso_reps", pesoCorporalKg: null, series: [{ tipoSerie: "normal", completada: true, pesoKg: 100, reps: 5, duracionS: null, distanciaM: null }] },
    ]);
  });

  it("comentarios con autor: el autor puede no tener perfil en la cadena", () => {
    expect(
      comentariosDeEntrenamientoDesdeServidor([
        { id: "c1", texto: "Bien", creado_en: "a", editado: false, autor_id: "u", autor_nombre: null, autor_apellido: null, es_propio: true },
      ]),
    ).toEqual([{ id: "c1", texto: "Bien", creadoEn: "a", editado: false, autorId: "u", autorNombre: null, autorApellido: null, esPropio: true }]);
  });

  it("mis comentarios y no leídos", () => {
    expect(
      misComentariosDesdeServidor([
        {
          id: "c1", texto: "Bien", creado_en: "a", editado: true, leido: false, entrenamiento_id: ENTRENO,
          entrenamiento_titulo: "Piernas", entrenamiento_inicio: "b", autor_nombre: "Elena", autor_apellido: "Ruiz",
        },
      ]),
    ).toEqual([
      {
        id: "c1", texto: "Bien", creadoEn: "a", editado: true, leido: false, entrenamientoId: ENTRENO,
        entrenamientoTitulo: "Piernas", entrenamientoInicio: "b", autorNombre: "Elena", autorApellido: "Ruiz",
      },
    ]);
    expect(noLeidosDesdeServidor([{ cantidad: "2", ultimo_texto: "Bien", ultimo_autor_nombre: "Elena", ultimo_autor_apellido: "Ruiz" }])).toEqual({
      cantidad: 2, ultimoTexto: "Bien", ultimoAutorNombre: "Elena", ultimoAutorApellido: "Ruiz",
    });
    expect(noLeidosDesdeServidor([])).toEqual({ cantidad: 0, ultimoTexto: null, ultimoAutorNombre: null, ultimoAutorApellido: null });
  });

  it("rechaza una fila con otra forma", () => {
    expect(() => misComentariosDesdeServidor([{ id: 1 }])).toThrow();
  });
});

describe("progreso de un ejercicio", () => {
  const sesion = (inicio: string, series: { tipoSerie: "normal" | "calentamiento"; pesoKg: number; reps: number }[]) => ({
    inicio,
    pesoCorporalKg: null,
    series: series.map((s) => ({ ...s, completada: true })),
  });

  it("un punto por sesión, de la más vieja a la más nueva, con mejor peso y 1RM estimado (Epley)", () => {
    const progreso = progresoDeEjercicio("peso_reps", [
      sesion("2026-12-08T10:00:00Z", [{ tipoSerie: "normal", pesoKg: 100, reps: 5 }]),
      sesion("2026-12-01T10:00:00Z", [
        { tipoSerie: "normal", pesoKg: 90, reps: 5 },
        { tipoSerie: "normal", pesoKg: 95, reps: 1 },
      ]),
    ]);
    expect(progreso.puntos).toEqual([
      { inicio: "2026-12-01T10:00:00Z", mejorPesoKg: 95, mejor1RM: 105 },
      { inicio: "2026-12-08T10:00:00Z", mejorPesoKg: 100, mejor1RM: 116.7 },
    ]);
    expect(progreso.mejorPeso).toEqual({ valor: 100, inicio: "2026-12-08T10:00:00Z" });
    expect(progreso.mejor1RM).toEqual({ valor: 116.7, inicio: "2026-12-08T10:00:00Z" });
  });

  it("el calentamiento no cuenta y el empate queda en la sesión más vieja", () => {
    const progreso = progresoDeEjercicio("peso_reps", [
      sesion("2026-12-01T10:00:00Z", [{ tipoSerie: "normal", pesoKg: 100, reps: 5 }]),
      sesion("2026-12-08T10:00:00Z", [
        { tipoSerie: "calentamiento", pesoKg: 140, reps: 3 },
        { tipoSerie: "normal", pesoKg: 100, reps: 5 },
      ]),
    ]);
    expect(progreso.mejorPeso).toEqual({ valor: 100, inicio: "2026-12-01T10:00:00Z" });
  });

  it("sin sesiones o sin peso: sin mejores valores", () => {
    expect(progresoDeEjercicio("peso_reps", [])).toEqual({ puntos: [], mejorPeso: null, mejor1RM: null });
    const plancha = progresoDeEjercicio("duracion", [{ inicio: "a", pesoCorporalKg: null, series: [{ tipoSerie: "normal", completada: true, duracionS: 60 }] }]);
    expect(plancha.mejorPeso).toBeNull();
    expect(plancha.mejor1RM).toBeNull();
    expect(plancha.puntos).toEqual([{ inicio: "a", mejorPesoKg: null, mejor1RM: null }]);
  });
});
