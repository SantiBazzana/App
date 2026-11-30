import { describe, expect, it } from "vitest";
import type { EjercicioParaMetricas, SerieParaMetricas } from "./tipos";
import { volumenEntrenamiento, volumenSerie } from "./volumen";
import { estimar1RM, mejor1RM } from "./uno-rm";
import { distribucionMuscular } from "./distribucion-muscular";

const serie = (s: Partial<SerieParaMetricas>): SerieParaMetricas => ({
  tipoSerie: "normal",
  completada: true,
  ...s,
});

const ejercicio = (e: Partial<EjercicioParaMetricas>): EjercicioParaMetricas => ({
  tipo: "peso_reps",
  musculoPrimario: "pecho",
  musculosSecundarios: [],
  series: [],
  ...e,
});

describe("Requirement: Series que cuentan para las métricas", () => {
  it("Calentamiento excluido", () => {
    const e = ejercicio({ series: [serie({ tipoSerie: "calentamiento", pesoKg: 40, reps: 12 })] });
    expect(volumenEntrenamiento([e], null).volumenKg).toBe(0);
  });

  it("Serie no completada excluida", () => {
    const e = ejercicio({ series: [serie({ completada: false, pesoKg: 60, reps: 10 })] });
    expect(volumenEntrenamiento([e], null).volumenKg).toBe(0);
  });

  it("Drop set cuenta", () => {
    const e = ejercicio({ series: [serie({ tipoSerie: "drop", pesoKg: 40, reps: 8 })] });
    expect(volumenEntrenamiento([e], null).volumenKg).toBe(320);
  });
});

describe("Requirement: Volumen de series con peso", () => {
  it("Peso y repeticiones", () => {
    expect(volumenSerie("peso_reps", serie({ pesoKg: 60, reps: 10 }), null)).toEqual({
      cuenta: true,
      volumenKg: 600,
    });
  });

  it("Volumen de un entrenamiento", () => {
    const e = ejercicio({
      series: [
        serie({ pesoKg: 60, reps: 10 }),
        serie({ pesoKg: 60, reps: 8 }),
        serie({ pesoKg: 50, reps: 10 }),
      ],
    });
    expect(volumenEntrenamiento([e], null).volumenKg).toBe(1580);
  });

  it("Ejercicios de duración o distancia", () => {
    const e = ejercicio({
      tipo: "distancia_duracion",
      series: [serie({ distanciaM: 5000, duracionS: 1800 })],
    });
    expect(volumenEntrenamiento([e], null).volumenKg).toBe(0);
  });
});

describe("Requirement: Volumen de ejercicios con peso corporal", () => {
  it("Dominadas con peso corporal", () => {
    expect(volumenSerie("reps_peso_corporal", serie({ reps: 10 }), 80)).toEqual({
      cuenta: true,
      volumenKg: 800,
    });
  });

  it("Fondos con lastre", () => {
    expect(volumenSerie("peso_corporal_lastre", serie({ reps: 5, pesoKg: 20 }), 80)).toEqual({
      cuenta: true,
      volumenKg: 500,
    });
  });

  it("Dominada asistida", () => {
    expect(volumenSerie("peso_corporal_asistido", serie({ reps: 8, pesoKg: 30 }), 80)).toEqual({
      cuenta: true,
      volumenKg: 400,
    });
  });

  it("Asistencia mayor que el peso", () => {
    expect(volumenSerie("peso_corporal_asistido", serie({ reps: 8, pesoKg: 70 }), 60)).toEqual({
      cuenta: true,
      volumenKg: 0,
    });
  });

  it("Sin peso corporal registrado", () => {
    const e = ejercicio({ tipo: "reps_peso_corporal", series: [serie({ reps: 10 })] });
    const r = volumenEntrenamiento([e], null);
    expect(r.volumenKg).toBe(0);
    expect(r.seriesExcluidasSinPesoCorporal).toBe(1);
  });
});

describe("Requirement: 1RM estimado", () => {
  it("Estimación estándar", () => {
    expect(estimar1RM(100, 5)).toBe(116.7);
  });

  it("Una repetición", () => {
    expect(estimar1RM(120, 1)).toBe(120);
  });

  it("Más de 12 repeticiones", () => {
    expect(estimar1RM(50, 15)).toBeNull();
  });

  it("Sin repeticiones o sin kilos no hay estimación", () => {
    expect(estimar1RM(100, 0)).toBeNull();
    expect(estimar1RM(0, 5)).toBeNull();
  });

  it("Mejor 1RM de un ejercicio", () => {
    const e = ejercicio({
      series: [
        serie({ pesoKg: 100, reps: 5 }),
        serie({ pesoKg: 110, reps: 2 }),
        serie({ tipoSerie: "calentamiento", pesoKg: 140, reps: 1 }),
      ],
    });
    expect(mejor1RM(e, null)).toBe(117.3);
  });
});

describe("Requirement: Distribución de series por músculo", () => {
  it("Primario y secundarios", () => {
    const banca = ejercicio({
      musculoPrimario: "pecho",
      musculosSecundarios: ["triceps", "hombros"],
      series: [serie({ pesoKg: 60, reps: 10 }), serie({ pesoKg: 60, reps: 10 }), serie({ pesoKg: 60, reps: 8 })],
    });
    expect(distribucionMuscular([banca])).toEqual({ pecho: 3, triceps: 1.5, hombros: 1.5 });
  });

  it("Suma entre ejercicios", () => {
    const banca = ejercicio({
      musculoPrimario: "pecho",
      musculosSecundarios: ["triceps"],
      series: [serie({ pesoKg: 60, reps: 10 }), serie({ pesoKg: 60, reps: 10 }), serie({ pesoKg: 60, reps: 10 })],
    });
    const fondos = ejercicio({
      tipo: "reps_peso_corporal",
      musculoPrimario: "triceps",
      series: [serie({ reps: 10 }), serie({ reps: 8 })],
    });
    expect(distribucionMuscular([banca, fondos]).triceps).toBe(3.5);
  });

  it("El calentamiento no suma series", () => {
    const e = ejercicio({ series: [serie({ tipoSerie: "calentamiento", pesoKg: 20, reps: 15 })] });
    expect(distribucionMuscular([e])).toEqual({});
  });
});
