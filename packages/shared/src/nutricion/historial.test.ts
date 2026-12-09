import { describe, expect, it } from "vitest";
import { mesDe, periodoAnterior, periodoSiguiente, resumenHistorialNutricion, semanaDe, type DiaNutricion } from "./historial";
import type { MetaGuardada } from "./metas-del-dia";

const meta = (tipoDia: MetaGuardada["tipoDia"], kcal: number, vigenteDesde = "2026-01-01"): MetaGuardada => ({
  vigenteDesde,
  tipoDia,
  kcal,
  proteinasG: 100,
  carbohidratosG: 200,
  grasasG: 60,
  aguaMl: null,
});

const dia = (fecha: string, kcal: number, p = 0, c = 0, g = 0): DiaNutricion => ({
  fecha,
  kcal,
  proteinasG: p,
  carbohidratosG: c,
  grasasG: g,
});

describe("semanaDe y mesDe", () => {
  it("la semana va de lunes a domingo", () => {
    expect(semanaDe("2026-12-08")).toEqual({ tipo: "semana", desde: "2026-12-07", hasta: "2026-12-13" });
    expect(semanaDe("2026-12-07")).toEqual({ tipo: "semana", desde: "2026-12-07", hasta: "2026-12-13" });
    expect(semanaDe("2026-12-13")).toEqual({ tipo: "semana", desde: "2026-12-07", hasta: "2026-12-13" });
  });

  it("una semana que cruza de mes y de año", () => {
    expect(semanaDe("2027-01-01")).toEqual({ tipo: "semana", desde: "2026-12-28", hasta: "2027-01-03" });
  });

  it("el mes calendario, con febrero bisiesto", () => {
    expect(mesDe("2026-11-15")).toEqual({ tipo: "mes", desde: "2026-11-01", hasta: "2026-11-30" });
    expect(mesDe("2028-02-10")).toEqual({ tipo: "mes", desde: "2028-02-01", hasta: "2028-02-29" });
    expect(mesDe("2026-12-31")).toEqual({ tipo: "mes", desde: "2026-12-01", hasta: "2026-12-31" });
  });

  it("período anterior y siguiente", () => {
    expect(periodoAnterior(semanaDe("2026-12-08"))).toEqual(semanaDe("2026-11-30"));
    expect(periodoSiguiente(semanaDe("2026-11-30"))).toEqual(semanaDe("2026-12-07"));
    expect(periodoAnterior(mesDe("2026-01-20"))).toEqual(mesDe("2025-12-01"));
    expect(periodoSiguiente(mesDe("2026-12-03"))).toEqual(mesDe("2027-01-01"));
  });
});

describe("resumenHistorialNutricion", () => {
  const metas = [meta("todos", 2000)];

  it("una fila por día del período con sus kcal contra la meta", () => {
    const r = resumenHistorialNutricion({
      periodo: semanaDe("2026-12-08"),
      hoy: "2026-12-08",
      dias: [dia("2026-12-07", 1800), dia("2026-12-08", 2100)],
      metas,
      diasConEntreno: [],
    });
    expect(r.filas.map((f) => [f.fecha, f.kcal, f.metaKcal, f.conRegistro])).toEqual([
      ["2026-12-07", 1800, 2000, true],
      ["2026-12-08", 2100, 2000, true],
    ]);
  });

  it("el promedio cuenta solo los días con registro", () => {
    const r = resumenHistorialNutricion({
      periodo: semanaDe("2026-11-30"),
      hoy: "2026-12-08",
      dias: [dia("2026-11-30", 1800, 90, 200, 60), dia("2026-12-02", 2000, 100, 210, 70), dia("2026-12-05", 2200, 110, 220, 80)],
      metas,
      diasConEntreno: [],
    });
    expect(r.diasConRegistro).toBe(3);
    expect(r.diasTranscurridos).toBe(7);
    expect(r.filas).toHaveLength(7);
    expect(r.filas[1]).toMatchObject({ fecha: "2026-12-01", kcal: 0, conRegistro: false, metaKcal: 2000 });
    expect(r.promedio).toEqual({ kcal: 2000, proteinasG: 100, carbohidratosG: 210, grasasG: 70, metaKcal: 2000 });
  });

  it("en la semana en curso solo cuentan los días hasta hoy", () => {
    const r = resumenHistorialNutricion({
      periodo: semanaDe("2026-12-09"),
      hoy: "2026-12-09",
      dias: [dia("2026-12-07", 1900), dia("2026-12-08", 2000), dia("2026-12-09", 2100)],
      metas,
      diasConEntreno: [],
    });
    expect(r.diasConRegistro).toBe(3);
    expect(r.diasTranscurridos).toBe(3);
    expect(r.filas.map((f) => f.fecha)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
  });

  it("la meta de cada día depende de si entrenó", () => {
    const r = resumenHistorialNutricion({
      periodo: semanaDe("2026-12-08"),
      hoy: "2026-12-13",
      dias: [dia("2026-12-08", 2000), dia("2026-12-09", 2400)],
      metas: [meta("entreno", 2400), meta("descanso", 2000)],
      diasConEntreno: ["2026-12-09"],
    });
    expect(r.filas[1]).toMatchObject({ fecha: "2026-12-08", metaKcal: 2000, huboEntreno: false });
    expect(r.filas[2]).toMatchObject({ fecha: "2026-12-09", metaKcal: 2400, huboEntreno: true });
    expect(r.promedio?.metaKcal).toBe(2200);
  });

  it("sin metas, la meta es nula y el promedio de meta también", () => {
    const r = resumenHistorialNutricion({
      periodo: semanaDe("2026-12-08"),
      hoy: "2026-12-13",
      dias: [dia("2026-12-08", 1500)],
      metas: [],
      diasConEntreno: [],
    });
    expect(r.filas[1]?.metaKcal).toBeNull();
    expect(r.promedio?.metaKcal).toBeNull();
  });

  it("un período sin registros no tiene promedio", () => {
    const r = resumenHistorialNutricion({ periodo: semanaDe("2026-11-16"), hoy: "2026-12-08", dias: [], metas, diasConEntreno: [] });
    expect(r.diasConRegistro).toBe(0);
    expect(r.diasTranscurridos).toBe(7);
    expect(r.promedio).toBeNull();
  });

  it("un período futuro no tiene días transcurridos", () => {
    const r = resumenHistorialNutricion({ periodo: semanaDe("2026-12-21"), hoy: "2026-12-08", dias: [], metas, diasConEntreno: [] });
    expect(r.filas).toEqual([]);
    expect(r.diasTranscurridos).toBe(0);
  });

  it("el mes, con promedios redondeados", () => {
    const r = resumenHistorialNutricion({
      periodo: mesDe("2026-11-10"),
      hoy: "2026-12-08",
      dias: [dia("2026-11-01", 1000, 10.04, 20, 5), dia("2026-11-30", 1001, 10.05, 21, 6)],
      metas,
      diasConEntreno: [],
    });
    expect(r.diasTranscurridos).toBe(30);
    expect(r.promedio).toEqual({ kcal: 1001, proteinasG: 10, carbohidratosG: 20.5, grasasG: 5.5, metaKcal: 2000 });
  });

  it("ignora días fuera del período", () => {
    const r = resumenHistorialNutricion({
      periodo: semanaDe("2026-12-08"),
      hoy: "2026-12-13",
      dias: [dia("2026-12-06", 3000), dia("2026-12-08", 1000)],
      metas,
      diasConEntreno: [],
    });
    expect(r.diasConRegistro).toBe(1);
    expect(r.promedio?.kcal).toBe(1000);
  });
});
