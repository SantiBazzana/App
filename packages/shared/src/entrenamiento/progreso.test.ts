import { describe, expect, it } from "vitest";
import {
  diasEntrenados,
  entrenamientoParaProgreso,
  mejorSerie,
  metricasDeSesion,
  metricasPorSemana,
  nivelMuscular,
  repeticionesDeEntrenamiento,
  semanasDelPeriodo,
  seriesQueCuentan,
} from "./progreso";
import { fechaLocal } from "./racha";
import type { SerieParaMetricas } from "./tipos";

const BA = "America/Argentina/Buenos_Aires";
const s = (pesoKg: number | null, reps: number | null, extra: Partial<SerieParaMetricas> = {}): SerieParaMetricas => ({
  tipoSerie: "normal",
  completada: true,
  pesoKg,
  reps,
  ...extra,
});

describe("Requirement: Repeticiones de un entrenamiento", () => {
  it("Suma de repeticiones", () => {
    const ejercicios = [
      { tipo: "peso_reps" as const, series: [s(60, 10), s(60, 8), s(40, 12, { tipoSerie: "calentamiento" })] },
    ];
    expect(repeticionesDeEntrenamiento(ejercicios)).toBe(18);
  });

  it("no suma series sin marcar ni series sin repeticiones", () => {
    const ejercicios = [
      { tipo: "peso_reps" as const, series: [s(60, 10, { completada: false })] },
      { tipo: "duracion" as const, series: [s(null, null, { duracionS: 60 })] },
      { tipo: "reps_peso_corporal" as const, series: [s(null, 12)] },
    ];
    expect(repeticionesDeEntrenamiento(ejercicios)).toBe(12);
  });

  it("cuenta las series que cuentan", () => {
    const ejercicios = [
      { tipo: "peso_reps" as const, series: [s(60, 10), s(40, 12, { tipoSerie: "calentamiento" }), s(60, 8, { completada: false })] },
      { tipo: "duracion" as const, series: [s(null, null, { duracionS: 60 })] },
    ];
    expect(seriesQueCuentan(ejercicios)).toBe(2);
  });
});

describe("Requirement: Mejor serie de un ejercicio", () => {
  const sesion = (inicio: string, series: SerieParaMetricas[], pesoCorporalKg: number | null = null) => ({ inicio, pesoCorporalKg, series });

  it("Por 1RM", () => {
    const mejor = mejorSerie("peso_reps", [sesion("2026-11-01T12:00:00Z", [s(100, 5), s(90, 10)])]);
    expect(mejor?.serie).toMatchObject({ pesoKg: 90, reps: 10 });
    expect(mejor?.unoRm).toBe(120);
  });

  it("Sin 1RM: por mayor volumen", () => {
    const mejor = mejorSerie("peso_reps", [sesion("2026-11-01T12:00:00Z", [s(40, 15), s(35, 20)])]);
    expect(mejor?.serie).toMatchObject({ pesoKg: 35, reps: 20 });
  });

  it("Empate: queda la de la sesión más antigua", () => {
    const mejor = mejorSerie("peso_reps", [
      sesion("2026-11-10T12:00:00Z", [s(100, 5)]),
      sesion("2026-11-03T12:00:00Z", [s(100, 5)]),
    ]);
    expect(mejor?.inicio).toBe("2026-11-03T12:00:00Z");
  });

  it("ignora calentamientos y series sin marcar", () => {
    const mejor = mejorSerie("peso_reps", [
      sesion("2026-11-01T12:00:00Z", [s(140, 3, { tipoSerie: "calentamiento" }), s(150, 1, { completada: false }), s(80, 5)]),
    ]);
    expect(mejor?.serie).toMatchObject({ pesoKg: 80, reps: 5 });
  });

  it("duración: la serie más larga", () => {
    const mejor = mejorSerie("duracion", [sesion("2026-11-01T12:00:00Z", [s(null, null, { duracionS: 60 }), s(null, null, { duracionS: 105 })])]);
    expect(mejor?.serie.duracionS).toBe(105);
  });

  it("distancia: la serie más larga en metros", () => {
    const mejor = mejorSerie("distancia_duracion", [
      sesion("2026-11-01T12:00:00Z", [s(null, null, { distanciaM: 5000, duracionS: 1800 }), s(null, null, { distanciaM: 3000, duracionS: 900 })]),
    ]);
    expect(mejor?.serie.distanciaM).toBe(5000);
  });

  it("peso corporal sin peso registrado: la de más repeticiones", () => {
    const mejor = mejorSerie("reps_peso_corporal", [sesion("2026-11-01T12:00:00Z", [s(null, 8), s(null, 12)])]);
    expect(mejor?.serie.reps).toBe(12);
  });

  it("sin series que cuentan no hay mejor serie", () => {
    expect(mejorSerie("peso_reps", [sesion("2026-11-01T12:00:00Z", [s(60, 10, { completada: false })])])).toBeNull();
  });
});

describe("Requirement: Métricas por sesión de un ejercicio", () => {
  it("Sesión de press de banca", () => {
    const m = metricasDeSesion("peso_reps", [s(100, 5), s(100, 5), s(90, 8)], null);
    expect(m).toMatchObject({ mejorPesoKg: 100, mejor1RM: 116.7, volumenKg: 1720, reps: 18 });
    expect(m.mejorSerie).toMatchObject({ pesoKg: 100, reps: 5 });
  });

  it("Sesión de plancha", () => {
    const m = metricasDeSesion("duracion", [s(null, null, { duracionS: 60 }), s(null, null, { duracionS: 45 })], null);
    expect(m).toMatchObject({ mejorPesoKg: null, mejor1RM: null, volumenKg: null, reps: null, mejorDuracionS: 60, duracionTotalS: 105 });
  });

  it("dominadas con peso corporal registrado", () => {
    const m = metricasDeSesion("reps_peso_corporal", [s(null, 10), s(null, 8)], 80);
    expect(m).toMatchObject({ mejorPesoKg: 80, volumenKg: 1440, reps: 18 });
  });

  it("dominadas sin peso corporal: sin peso ni volumen, con reps", () => {
    const m = metricasDeSesion("reps_peso_corporal", [s(null, 10)], null);
    expect(m).toMatchObject({ mejorPesoKg: null, volumenKg: null, mejor1RM: null, reps: 10 });
  });

  it("sin series que cuentan todo queda vacío", () => {
    const m = metricasDeSesion("peso_reps", [s(60, 10, { tipoSerie: "calentamiento" })], null);
    expect(m).toMatchObject({ mejorPesoKg: null, mejor1RM: null, volumenKg: null, reps: null, mejorSerie: null });
  });
});

describe("Requirement: Métricas por semana local", () => {
  // Viernes 4 de diciembre de 2026, 12:00 en Buenos Aires.
  const AHORA = new Date("2026-12-04T15:00:00Z");
  const e = (inicio: string, duracionS: number, volumenKg: number, reps: number) => ({ inicio, duracionS, volumenKg, reps });

  it("Trece semanas", () => {
    const semanas = metricasPorSemana(
      [e("2026-12-02T15:00:00Z", 3600, 5000, 50), e("2026-11-11T15:00:00Z", 2700, 4000, 40), e("2026-11-12T15:00:00Z", 1800, 1000, 10)],
      AHORA,
      BA,
      13,
    );
    expect(semanas).toHaveLength(13);
    expect(semanas[12]).toMatchObject({ lunes: "2026-11-30", duracionS: 3600, volumenKg: 5000, reps: 50, entrenamientos: 1 });
    expect(semanas[9]).toMatchObject({ lunes: "2026-11-09", duracionS: 4500, volumenKg: 5000, reps: 50, entrenamientos: 2 });
    expect(semanas.filter((x) => x.entrenamientos === 0)).toHaveLength(11);
    expect(semanas[0]?.lunes).toBe("2026-09-07");
  });

  it("Domingo a la noche", () => {
    // Domingo 29/11 23:30 en Buenos Aires = lunes 30/11 02:30 UTC.
    const semanas = metricasPorSemana([e("2026-11-30T02:30:00Z", 60, 100, 10)], AHORA, BA, 2);
    expect(semanas[0]).toMatchObject({ lunes: "2026-11-23", entrenamientos: 1 });
    expect(semanas[1]).toMatchObject({ lunes: "2026-11-30", entrenamientos: 0 });
  });

  it("deja afuera lo anterior al período", () => {
    const semanas = metricasPorSemana([e("2026-01-05T15:00:00Z", 60, 100, 10)], AHORA, BA, 13);
    expect(semanas.every((x) => x.entrenamientos === 0)).toBe(true);
  });

  it("cruza el cambio de año", () => {
    const semanas = semanasDelPeriodo(new Date("2027-01-06T15:00:00Z"), BA, 2);
    expect(semanas.map((x) => x.lunes)).toEqual(["2026-12-28", "2027-01-04"]);
  });
});

describe("Requirement: Calendario de días entrenados", () => {
  it("Día marcado en hora local", () => {
    // Martes 24/11 22:30 en Buenos Aires = miércoles 25/11 01:30 UTC.
    expect(diasEntrenados([{ inicio: "2026-11-25T01:30:00Z" }], BA)).toEqual({ "2026-11-24": 1 });
  });

  it("cuenta varios entrenamientos el mismo día", () => {
    expect(diasEntrenados([{ inicio: "2026-11-19T11:10:00Z" }, { inicio: "2026-11-19T22:40:00Z" }], BA)).toEqual({ "2026-11-19": 2 });
  });

  it("fechaLocal usa la zona pedida", () => {
    expect(fechaLocal(new Date("2026-11-25T01:30:00Z"), BA)).toBe("2026-11-24");
    expect(fechaLocal(new Date("2026-11-25T01:30:00Z"), "UTC")).toBe("2026-11-25");
  });
});

describe("Requirement: Mapa muscular semanal (escalones)", () => {
  it("0 series no tiene color", () => {
    expect(nivelMuscular(0)).toBe(0);
  });

  it("sube por escalones en 3, 6 y 10 series", () => {
    expect([0.5, 3, 3.5, 6, 6.5, 10, 10.5].map(nivelMuscular)).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
});

describe("entrenamientoParaProgreso (entrenos del teléfono con la forma del servidor)", () => {
  it("calcula volumen, reps y series por ejercicio con packages/shared", () => {
    const r = entrenamientoParaProgreso({
      id: "e1",
      titulo: "Empuje",
      inicio: "2026-12-03T11:00:00Z",
      fin: "2026-12-03T12:05:30Z",
      pesoCorporalKg: 80,
      ejercicios: [
        { ejercicioId: "banca", tipo: "peso_reps", series: [s(60, 10), s(40, 12, { tipoSerie: "calentamiento" })] },
        { ejercicioId: "dominadas", tipo: "reps_peso_corporal", series: [s(null, 10), s(null, 5, { completada: false })] },
        { ejercicioId: "nada", tipo: "peso_reps", series: [s(60, 10, { completada: false })] },
      ],
    });
    expect(r).toEqual({
      id: "e1",
      titulo: "Empuje",
      inicio: "2026-12-03T11:00:00Z",
      fin: "2026-12-03T12:05:30Z",
      duracionS: 3930,
      volumenKg: 1400,
      reps: 20,
      series: 2,
      ejercicios: [
        { ejercicioId: "banca", series: 1 },
        { ejercicioId: "dominadas", series: 1 },
      ],
    });
  });
});
