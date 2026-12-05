// El cliente real arranca un temporizador de refresco de sesión que loguea después de los tests.
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

import type { EntrenamientoParaProgreso } from "@app/shared";
import type { EntrenamientoLocalDeProgreso } from "@/offline/progreso-local";
import {
  combinarEntrenamientos,
  ejerciciosEntrenados,
  entrenamientosDesdeServidor,
  estaSemana,
  musculosDeLaSemana,
  sesionesDesdeServidor,
} from "./progreso";

const BA = "America/Argentina/Buenos_Aires";
const E = (id: string, inicio: string, extra: Partial<EntrenamientoParaProgreso> = {}): EntrenamientoParaProgreso => ({
  id,
  titulo: id,
  inicio,
  fin: inicio,
  duracionS: 3600,
  volumenKg: 1000,
  reps: 50,
  series: 5,
  ejercicios: [],
  ...extra,
});
const L = (e: EntrenamientoParaProgreso, estado: EntrenamientoLocalDeProgreso["estado"]): EntrenamientoLocalDeProgreso => ({ ...e, estado });

describe("Requirement: Progreso sin conexión — combinar servidor y teléfono", () => {
  it("Entreno pendiente con conexión: cuenta una sola vez", () => {
    const servidor = [E("a", "2026-11-01T12:00:00Z"), E("b", "2026-11-08T12:00:00Z")];
    const locales = [L(E("b", "2026-11-08T12:00:00Z"), "sincronizado"), L(E("c", "2026-12-04T12:00:00Z"), "pendiente")];
    expect(combinarEntrenamientos(servidor, { entrenamientos: locales, borrados: [] }).map((e) => e.id)).toEqual(["a", "b", "c"]);
  });

  it("una edición pendiente gana sobre la versión del servidor", () => {
    const servidor = [E("a", "2026-11-01T12:00:00Z", { volumenKg: 1000 })];
    const locales = [L(E("a", "2026-11-01T12:00:00Z", { volumenKg: 1500 }), "pendiente")];
    expect(combinarEntrenamientos(servidor, { entrenamientos: locales, borrados: [] })[0]?.volumenKg).toBe(1500);
  });

  it("lo sincronizado usa la versión del servidor", () => {
    const servidor = [E("a", "2026-11-01T12:00:00Z", { volumenKg: 1000 })];
    const locales = [L(E("a", "2026-11-01T12:00:00Z", { volumenKg: 900 }), "sincronizado")];
    expect(combinarEntrenamientos(servidor, { entrenamientos: locales, borrados: [] })[0]?.volumenKg).toBe(1000);
  });

  it("lo borrado en el teléfono no se muestra aunque el servidor lo tenga", () => {
    const servidor = [E("a", "2026-11-01T12:00:00Z"), E("b", "2026-11-08T12:00:00Z")];
    expect(combinarEntrenamientos(servidor, { entrenamientos: [], borrados: ["a"] }).map((e) => e.id)).toEqual(["b"]);
  });

  it("sin servidor (sin conexión) quedan solo los del teléfono, ordenados", () => {
    const locales = [L(E("c", "2026-12-04T12:00:00Z"), "pendiente"), L(E("b", "2026-11-08T12:00:00Z"), "sincronizado")];
    expect(combinarEntrenamientos(null, { entrenamientos: locales, borrados: [] }).map((e) => e.id)).toEqual(["b", "c"]);
  });
});

describe("Lectura del servidor (validada con Zod)", () => {
  it("convierte las filas de entrenamientos_para_progreso", () => {
    const filas = [
      {
        id: "a",
        titulo: "Empuje",
        inicio: "2026-11-19T11:10:00+00:00",
        fin: "2026-11-19T12:15:00+00:00",
        duracion_s: 3900,
        volumen_kg: 1600,
        reps: 23,
        series: 3,
        ejercicios: [{ ejercicioId: "banca", series: 2 }],
      },
    ];
    expect(entrenamientosDesdeServidor(filas)).toEqual([
      {
        id: "a",
        titulo: "Empuje",
        inicio: "2026-11-19T11:10:00+00:00",
        fin: "2026-11-19T12:15:00+00:00",
        duracionS: 3900,
        volumenKg: 1600,
        reps: 23,
        series: 3,
        ejercicios: [{ ejercicioId: "banca", series: 2 }],
      },
    ]);
  });

  it("rechaza una forma inesperada", () => {
    expect(() => entrenamientosDesdeServidor([{ id: "a" }])).toThrow();
  });

  it("convierte las filas de series_de_ejercicio con las series completadas", () => {
    const filas = [
      {
        entrenamiento_id: "a",
        inicio: "2026-11-19T11:10:00+00:00",
        tipo_ejercicio: "peso_reps",
        peso_corporal_kg: 80,
        series: [{ tipoSerie: "normal", pesoKg: 100, reps: 5, duracionS: null, distanciaM: null }],
      },
    ];
    expect(sesionesDesdeServidor(filas)).toEqual([
      {
        entrenamientoId: "a",
        inicio: "2026-11-19T11:10:00+00:00",
        tipo: "peso_reps",
        pesoCorporalKg: 80,
        series: [{ tipoSerie: "normal", completada: true, pesoKg: 100, reps: 5, duracionS: null, distanciaM: null }],
      },
    ]);
  });
});

describe("Requirement: Esta semana en Inicio", () => {
  it("Semana con entrenamientos", () => {
    const ahora = new Date("2026-12-04T15:00:00Z");
    const entrenos = [
      E("1", "2026-12-01T12:00:00Z", { volumenKg: 2400 }),
      E("2", "2026-12-03T12:00:00Z", { volumenKg: 3000 }),
      E("3", "2026-11-25T12:00:00Z"),
      E("4", "2026-11-18T12:00:00Z"),
      E("5", "2026-11-11T12:00:00Z"),
    ];
    expect(estaSemana(entrenos, ahora, BA)).toEqual({ entrenamientos: 2, racha: 4, volumenKg: 5400 });
  });

  it("sin entrenamientos todo en cero", () => {
    expect(estaSemana([], new Date("2026-12-04T15:00:00Z"), BA)).toEqual({ entrenamientos: 0, racha: 0, volumenKg: 0 });
  });
});

describe("Requirement: Ejercicios entrenados", () => {
  it("del más reciente al más viejo, con la última vez y la cantidad de sesiones", () => {
    const entrenos = [
      E("1", "2026-11-01T12:00:00Z", { ejercicios: [{ ejercicioId: "banca", series: 3 }, { ejercicioId: "plancha", series: 2 }] }),
      E("2", "2026-11-20T12:00:00Z", { ejercicios: [{ ejercicioId: "banca", series: 3 }] }),
    ];
    expect(ejerciciosEntrenados(entrenos)).toEqual([
      { ejercicioId: "banca", ultimaVez: "2026-11-20T12:00:00Z", sesiones: 2 },
      { ejercicioId: "plancha", ultimaVez: "2026-11-01T12:00:00Z", sesiones: 1 },
    ]);
  });
});

describe("Requirement: Mapa muscular semanal", () => {
  const musculos = new Map([
    ["banca", { musculoPrimario: "pecho" as const, musculosSecundarios: ["triceps" as const, "hombros" as const] }],
    ["fondos", { musculoPrimario: "triceps" as const, musculosSecundarios: [] }],
  ]);

  it("Semana actual: 1 por primario y 0,5 por secundario, de más a menos", () => {
    const entrenos = [
      E("1", "2026-12-01T12:00:00Z", { ejercicios: [{ ejercicioId: "banca", series: 3 }] }),
      E("2", "2026-12-02T12:00:00Z", { ejercicios: [{ ejercicioId: "fondos", series: 2 }] }),
      E("3", "2026-11-20T12:00:00Z", { ejercicios: [{ ejercicioId: "banca", series: 9 }] }),
    ];
    const semana = musculosDeLaSemana(entrenos, musculos, new Date("2026-12-04T15:00:00Z"), BA, 0);
    expect(semana).toEqual([
      { musculo: "triceps", series: 3.5 },
      { musculo: "pecho", series: 3 },
      { musculo: "hombros", series: 1.5 },
    ]);
  });

  it("Semana sin entrenar: lista vacía", () => {
    expect(musculosDeLaSemana([], musculos, new Date("2026-12-04T15:00:00Z"), BA, -1)).toEqual([]);
  });

  it("un ejercicio sin datos de músculos no suma", () => {
    const entrenos = [E("1", "2026-12-01T12:00:00Z", { ejercicios: [{ ejercicioId: "desconocido", series: 3 }] })];
    expect(musculosDeLaSemana(entrenos, musculos, new Date("2026-12-04T15:00:00Z"), BA, 0)).toEqual([]);
  });
});
