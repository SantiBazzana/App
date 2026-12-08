import { describe, expect, it } from "vitest";
import {
  camposFueraDeLimite,
  totalesDeReceta,
  valoresDePorcion,
  valoresPor100g,
  vistaPreviaReceta,
} from "./alimentos-propios";

describe("Requirement: Alimento propio por porción de referencia (C-24, D1)", () => {
  it("convierte los valores de una unidad de 50 g a 100 g, con los decimales de la base", () => {
    expect(
      valoresPor100g({ gramos: 50, kcal: 40, proteinasG: 1.75, carbohidratosG: 6.3, grasasG: 0.25, fibraG: 0.4, sodioMg: 35 }),
    ).toEqual({
      kcal100g: 80,
      proteinas100g: 3.5,
      carbohidratos100g: 12.6,
      grasas100g: 0.5,
      fibra100g: 0.8,
      azucares100g: null,
      sodioMg100g: 70,
    });
  });

  it("redondea como las columnas: kcal a 0,1 y macros a 0,01 (7 kcal en 30 g = 23,3)", () => {
    expect(valoresPor100g({ gramos: 30, kcal: 7, proteinasG: 1, carbohidratosG: 0, grasasG: 0 })).toMatchObject({
      kcal100g: 23.3,
      proteinas100g: 3.33,
    });
  });

  it("vuelve a la porción para editar", () => {
    expect(valoresDePorcion({ kcal100g: 80, proteinas100g: 3.5, carbohidratos100g: 12.6, grasas100g: 0.5 }, 50)).toEqual({
      kcal: 40,
      proteinasG: 1.8,
      carbohidratosG: 6.3,
      grasasG: 0.3,
    });
  });

  it("90 kcal en 10 g son 900 kcal cada 100 g: el máximo, todavía válido", () => {
    const v = valoresPor100g({ gramos: 10, kcal: 90, proteinasG: 0, carbohidratosG: 0, grasasG: 10 });
    expect(camposFueraDeLimite(v)).toEqual([]);
  });

  it("marca los campos que superan los límites de la base", () => {
    const v = valoresPor100g({ gramos: 10, kcal: 95, proteinasG: 11, carbohidratosG: 0, grasasG: 0, sodioMg: 20000 });
    expect(camposFueraDeLimite(v)).toEqual(["kcal", "proteinasG", "sodioMg"]);
  });
});

describe("Requirement: Receta con ingredientes y porciones — vista previa igual a la base (paridad con el trigger de C-20)", () => {
  const arroz = { kcal100g: 130, proteinas100g: 2.69, carbohidratos100g: 28.17, grasas100g: 0.28 };
  const lenteja = { kcal100g: 100, proteinas100g: 5, carbohidratos100g: 10, grasas100g: 1 };
  const cebolla = { kcal100g: 40, proteinas100g: 5, carbohidratos100g: 10, grasas100g: 1 };

  it("guiso: 200 g de arroz, 300 g de lenteja y 100 g de cebolla en 2 porciones", () => {
    expect(
      totalesDeReceta(
        [
          { ...arroz, gramos: 200 },
          { ...lenteja, gramos: 300 },
          { ...cebolla, gramos: 100 },
        ],
        2,
      ),
    ).toEqual({ gramosPorcion: 300, kcal: 300, proteinasG: 12.7, carbohidratosG: 48.2, grasasG: 2.3 });
  });

  it("casos calculados en Postgres: tercios y empates en 0,05", () => {
    const cero = { carbohidratos100g: 0, grasas100g: 0 };
    expect(
      totalesDeReceta(
        [
          { kcal100g: 33.3, proteinas100g: 1.15, ...cero, gramos: 45.5 },
          { kcal100g: 0.5, proteinas100g: 0.05, ...cero, gramos: 0.3 },
        ],
        3,
      ),
    ).toMatchObject({ gramosPorcion: 15.3, kcal: 5.1, proteinasG: 0.2 });
    expect(totalesDeReceta([{ kcal100g: 100, proteinas100g: 0.1, ...cero, gramos: 0.5 }], 3)).toMatchObject({
      gramosPorcion: 0.2,
      kcal: 0.2,
      proteinasG: 0,
    });
    expect(
      totalesDeReceta(
        [
          { kcal100g: 25, proteinas100g: 0.25, ...cero, gramos: 1 },
          { kcal100g: 0, proteinas100g: 0, ...cero, gramos: 1 },
        ],
        1,
      ),
    ).toMatchObject({ gramosPorcion: 2, kcal: 0.3, proteinasG: 0 });
  });

  it("sin ingredientes, todo en 0", () => {
    expect(totalesDeReceta([], 4)).toEqual({ gramosPorcion: 0, kcal: 0, proteinasG: 0, carbohidratosG: 0, grasasG: 0 });
  });
});

describe("Requirement: Recetas en Agregar — vista previa del ítem (paridad con el snapshot de C-20)", () => {
  const budin = { gramosPorcion: 100, kcal: 250, proteinasG: 5, carbohidratosG: 10, grasasG: 1 };

  it("1,5 porciones de 250 kcal son 375 kcal", () => {
    expect(vistaPreviaReceta(budin, 1.5)).toEqual({ gramos: 150, kcal: 375, proteinasG: 7.5, carbohidratosG: 15, grasasG: 1.5 });
  });

  it("redondea el empate como la base: ½ porción de 33,3 kcal = 16,7", () => {
    expect(vistaPreviaReceta({ ...budin, kcal: 33.3, grasasG: 0.3 }, 0.5)).toMatchObject({ kcal: 16.7 });
    expect(vistaPreviaReceta({ ...budin, grasasG: 0.3 }, 2.5)).toMatchObject({ grasasG: 0.8 });
  });
});
