import { describe, expect, it } from "vitest";
import { camposConError } from "./errores";
import { metaEditadaSchema, RANGO_AGUA_ML, RANGO_KCAL, RANGO_MACRO_G } from "./metas";

const valida = { kcal: 1850, proteinasG: 108, carbohidratosG: 240, grasasG: 51, aguaMl: null };

describe("Requirement: Límites de los valores editados", () => {
  it("los rangos coinciden con los de la base", () => {
    expect(RANGO_KCAL).toEqual({ min: 500, max: 10000 });
    expect(RANGO_MACRO_G).toEqual({ min: 0, max: 1000 });
    expect(RANGO_AGUA_ML).toEqual({ min: 0, max: 10000 });
  });

  it("acepta una meta válida, con y sin agua", () => {
    expect(metaEditadaSchema.safeParse(valida).success).toBe(true);
    expect(metaEditadaSchema.safeParse({ ...valida, aguaMl: 2000 }).success).toBe(true);
  });

  it("Kcal demasiado bajas: 300 kcal se rechaza en el campo kcal", () => {
    const r = metaEditadaSchema.safeParse({ ...valida, kcal: 300 });
    expect(r.success).toBe(false);
    expect(camposConError(r)).toEqual(["kcal"]);
  });

  it.each([
    ["kcal", 499, false],
    ["kcal", 500, true],
    ["kcal", 10000, true],
    ["kcal", 10001, false],
    ["kcal", 1850.5, false],
    ["proteinasG", -1, false],
    ["proteinasG", 1000, true],
    ["grasasG", 1001, false],
    ["carbohidratosG", 0, true],
    ["aguaMl", 10001, false],
    ["aguaMl", 0, true],
  ] as const)("%s = %d → válido: %s", (campo, valor, ok) => {
    expect(metaEditadaSchema.safeParse({ ...valida, [campo]: valor }).success).toBe(ok);
  });
});
