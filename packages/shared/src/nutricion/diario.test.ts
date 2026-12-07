import { describe, expect, it } from "vitest";
import { progresoContraMeta, totalesDelDia, vistaPreviaItem, type ItemDelDia } from "./diario";

const item = (momento: ItemDelDia["momento"], kcal: number, p = 0, c = 0, g = 0): ItemDelDia => ({
  momento,
  kcal,
  proteinasG: p,
  carbohidratosG: c,
  grasasG: g,
});

describe("Requirement: Diario del día — totales", () => {
  it("suma el día y cada momento, con un decimal", () => {
    const t = totalesDelDia([item("desayuno", 300.15, 10, 40, 8), item("desayuno", 120, 4, 20, 2.05), item("cena", 650.1, 35, 60, 25)]);
    expect(t.total).toEqual({ kcal: 1070.3, proteinasG: 49, carbohidratosG: 120, grasasG: 35.1 });
    expect(t.porMomento.desayuno).toEqual({ kcal: 420.2, proteinasG: 14, carbohidratosG: 60, grasasG: 10.1 });
    expect(t.porMomento.merienda).toEqual({ kcal: 0, proteinasG: 0, carbohidratosG: 0, grasasG: 0 });
  });

  it("un día sin ítems da todo en cero", () => {
    expect(totalesDelDia([]).total).toEqual({ kcal: 0, proteinasG: 0, carbohidratosG: 0, grasasG: 0 });
  });
});

describe("Requirement: Diario del día — progreso contra la meta", () => {
  const meta = { kcal: 2000, proteinasG: 150, carbohidratosG: 200, grasasG: 65 };

  it("Día con comidas: consumidas y restantes", () => {
    const p = progresoContraMeta({ kcal: 1450, proteinasG: 90, carbohidratosG: 150, grasasG: 40 }, meta);
    expect(p.kcal).toEqual({ consumido: 1450, meta: 2000, restante: 550, porcentaje: 73 });
    expect(p.proteinasG).toEqual({ consumido: 90, meta: 150, restante: 60, porcentaje: 60 });
  });

  it("Se pasó de la meta: restante negativo y porcentaje sin tope", () => {
    const p = progresoContraMeta({ kcal: 2300, proteinasG: 160, carbohidratosG: 210, grasasG: 70 }, meta);
    expect(p.kcal).toEqual({ consumido: 2300, meta: 2000, restante: -300, porcentaje: 115 });
  });

  it("sin meta: solo lo consumido", () => {
    const p = progresoContraMeta({ kcal: 800, proteinasG: 30, carbohidratosG: 100, grasasG: 20 }, null);
    expect(p.kcal).toEqual({ consumido: 800, meta: null, restante: null, porcentaje: null });
  });
});

describe("Requirement: Agregar por búsqueda — vista previa igual a la base (paridad con el trigger de C-20)", () => {
  const arroz = { kcal100g: 130, proteinas100g: 2.69, carbohidratos100g: 28.17, grasas100g: 0.28 };

  it("Vista previa por porción: 2 tazas de 158 g", () => {
    expect(vistaPreviaItem(arroz, { porcionGramos: 158, cantidad: 2 })).toEqual({
      gramos: 316,
      kcal: 410.8,
      proteinasG: 8.5,
      carbohidratosG: 89,
      grasasG: 0.9,
    });
  });

  it("casos del snapshot de C-20: 150 g de 200 kcal y 2 porciones de 50 g de 100 kcal", () => {
    const base = { kcal100g: 200, proteinas100g: 10, carbohidratos100g: 20, grasas100g: 5 };
    expect(vistaPreviaItem(base, { gramos: 150 })).toMatchObject({ gramos: 150, kcal: 300, proteinasG: 15, carbohidratosG: 30, grasasG: 7.5 });
    expect(vistaPreviaItem({ ...base, kcal100g: 100 }, { porcionGramos: 50, cantidad: 2 })).toMatchObject({ gramos: 100, kcal: 100 });
  });

  it("redondea los gramos primero, como la base (1,5 porciones de 33,3 g = 50 g)", () => {
    expect(vistaPreviaItem({ kcal100g: 100, proteinas100g: 0, carbohidratos100g: 0, grasas100g: 0 }, { porcionGramos: 33.3, cantidad: 1.5 })).toMatchObject({
      gramos: 50,
      kcal: 50,
    });
  });
});
