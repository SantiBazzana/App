import { describe, expect, it } from "vitest";
import type { EjercicioParaMetricas, SerieParaMetricas } from "./tipos";
import { resumenDeEntrenamiento } from "./resumen";

const serie = (s: Partial<SerieParaMetricas>): SerieParaMetricas => ({
  tipoSerie: "normal",
  completada: true,
  ...s,
});

const ejercicio = (e: Partial<EjercicioParaMetricas>): EjercicioParaMetricas => ({
  tipo: "peso_reps",
  musculoPrimario: "cuadriceps",
  musculosSecundarios: [],
  series: [],
  ...e,
});

const INICIO = "2026-12-04T18:05:00.000Z";
const FIN = "2026-12-04T18:57:40.000Z";

describe("Requirement: Qué cuenta en el resumen", () => {
  it("Calentamiento y series sin marcar no cuentan", () => {
    const sentadilla = ejercicio({
      series: [
        serie({ tipoSerie: "calentamiento", pesoKg: 40, reps: 10 }),
        serie({ tipoSerie: "calentamiento", pesoKg: 40, reps: 10 }),
        serie({ pesoKg: 80, reps: 8 }),
        serie({ pesoKg: 80, reps: 8 }),
        serie({ pesoKg: 80, reps: 8 }),
        serie({ completada: false, pesoKg: 80, reps: 8 }),
      ],
    });
    const r = resumenDeEntrenamiento({ inicio: INICIO, fin: FIN, ejercicios: [sentadilla], pesoCorporalKg: null });
    expect(r.volumenKg).toBe(1920);
    expect(r.series).toBe(3);
  });

  it("Series con peso corporal sin peso registrado: no suman y se informan", () => {
    const dominadas = ejercicio({
      tipo: "reps_peso_corporal",
      musculoPrimario: "dorsales",
      series: [serie({ reps: 8 }), serie({ reps: 8 }), serie({ reps: 7 })],
    });
    const banca = ejercicio({ musculoPrimario: "pecho", series: [serie({ pesoKg: 60, reps: 10 })] });
    const r = resumenDeEntrenamiento({ inicio: INICIO, fin: FIN, ejercicios: [dominadas, banca], pesoCorporalKg: null });
    expect(r.volumenKg).toBe(600);
    expect(r.seriesSinPesoCorporal).toBe(3);
    expect(r.series).toBe(4);
  });

  it("Duración en minutos completos entre el inicio y el fin", () => {
    const r = resumenDeEntrenamiento({ inicio: INICIO, fin: FIN, ejercicios: [], pesoCorporalKg: null });
    expect(r.duracionMin).toBe(52);
  });

  it("Sin fin todavía: duración 0, no negativa", () => {
    const r = resumenDeEntrenamiento({ inicio: INICIO, fin: null, ejercicios: [], pesoCorporalKg: null });
    expect(r.duracionMin).toBe(0);
  });
});

describe("Requirement: Músculos trabajados", () => {
  it("Principal y secundario, ordenados por series", () => {
    const banca = ejercicio({
      musculoPrimario: "pecho",
      musculosSecundarios: ["triceps"],
      series: [serie({ pesoKg: 60, reps: 10 }), serie({ pesoKg: 60, reps: 10 }), serie({ pesoKg: 60, reps: 10 })],
    });
    const r = resumenDeEntrenamiento({ inicio: INICIO, fin: FIN, ejercicios: [banca], pesoCorporalKg: null });
    expect(r.musculos).toEqual([
      { musculo: "pecho", series: 3 },
      { musculo: "triceps", series: 1.5 },
    ]);
  });

  it("Empate: orden alfabético estable", () => {
    const a = ejercicio({ musculoPrimario: "gluteos", series: [serie({ pesoKg: 50, reps: 10 })] });
    const b = ejercicio({ musculoPrimario: "biceps", series: [serie({ pesoKg: 10, reps: 10 })] });
    const r = resumenDeEntrenamiento({ inicio: INICIO, fin: FIN, ejercicios: [a, b], pesoCorporalKg: null });
    expect(r.musculos.map((m) => m.musculo)).toEqual(["biceps", "gluteos"]);
  });

  it("Ejercicio sin series que cuenten no suma músculos", () => {
    const e = ejercicio({ series: [serie({ tipoSerie: "calentamiento", pesoKg: 40, reps: 10 })] });
    const r = resumenDeEntrenamiento({ inicio: INICIO, fin: FIN, ejercicios: [e], pesoCorporalKg: null });
    expect(r.musculos).toEqual([]);
  });
});
