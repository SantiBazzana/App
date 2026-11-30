import { describe, expect, it } from "vitest";
import { KG_POR_LB, kgALb, lbAKg, mostrarDistancia, mostrarPeso } from "./unidades";

describe("Requirement: Conversión de unidades de presentación", () => {
  it("usa la equivalencia exacta 1 lb = 0,45359237 kg", () => {
    expect(KG_POR_LB).toBe(0.45359237);
  });

  it("Mostrar kilos en libras", () => {
    expect(mostrarPeso(100, "lb")).toBe(220.5);
  });

  it("Cargar en libras", () => {
    const guardado = lbAKg(135);
    expect(guardado).toBeCloseTo(61.23496995, 8);
    expect(mostrarPeso(guardado, "kg")).toBe(61.2);
  });

  it("Ida y vuelta sin pérdida", () => {
    expect(kgALb(lbAKg(135))).toBeCloseTo(135, 10);
  });

  it("Distancias: se guardan en metros y se muestran en km con un decimal", () => {
    expect(mostrarDistancia(5250)).toBe(5.3);
  });
});
