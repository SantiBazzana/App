import { describe, expect, it } from "vitest";
import { redondear } from "./redondear";

describe("redondear", () => {
  it("corrige errores de punto flotante", () => {
    expect(redondear(0.1 + 0.2, 1)).toBe(0.3);
    expect(redondear(1.005, 2)).toBe(1.01);
  });

  it("redondea al entero más cercano con 0 decimales", () => {
    expect(redondear(2759.0, 0)).toBe(2759);
    expect(redondear(2207.2, 0)).toBe(2207);
    expect(redondear(3034.9, 0)).toBe(3035);
  });

  it("redondea a un decimal", () => {
    expect(redondear(116.6666, 1)).toBe(116.7);
    expect(redondear(220.462262, 1)).toBe(220.5);
  });

  it("maneja negativos de forma simétrica", () => {
    expect(redondear(-1.25, 1)).toBe(-1.3);
  });
});
