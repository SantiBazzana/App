import { describe, expect, it } from "vitest";

import {
  comidaQueSigue,
  copiarDia,
  diaDeSemana,
  diasDelDiario,
  dietaSchema,
  itemsParaGuardar,
  miDietaSchema,
  totalesDeDiaDeDieta,
  type ItemDeDieta,
} from "./dietas.ts";

const item = (extra: Partial<ItemDeDieta> = {}): ItemDeDieta => ({
  dia: 1,
  momento: "desayuno",
  alimentoId: "f7150000-0000-4000-8000-000000000001",
  porcionId: null,
  porcionNombre: null,
  porcionGramos: null,
  cantidadPorciones: null,
  gramos: 100,
  cantidadTexto: null,
  nombre: "Pan de prueba",
  kcal: 250.1,
  proteinasG: 10.1,
  carbohidratosG: 40.2,
  grasasG: 4.1,
  nota: null,
  ...extra,
});
const libre = (extra: Partial<ItemDeDieta> = {}): ItemDeDieta =>
  item({ alimentoId: null, gramos: null, kcal: null, proteinasG: null, carbohidratosG: null, grasasG: null, nombre: "Ensalada", ...extra });

describe("Requirement: Valores congelados y totales", () => {
  it("suma por comida y por día sin errores de punto flotante y cuenta los ítems sin valores", () => {
    const t = totalesDeDiaDeDieta([item(), item({ kcal: 0.2, momento: "cena" }), libre(), item({ dia: 2 })], 1);
    expect(t.total.kcal).toBe(250.3);
    expect(t.porMomento.desayuno.kcal).toBe(250.1);
    expect(t.itemsSinValores).toBe(1);
  });

  it("un día sin nada da cero", () => {
    expect(totalesDeDiaDeDieta([item()], 7).total.kcal).toBe(0);
  });
});

describe("Requirement: Copiar días", () => {
  it("reemplaza lo que había en los días de destino y no toca el resto", () => {
    const r = copiarDia([item(), item({ dia: 2, nombre: "Viejo" }), item({ dia: 3, nombre: "Queda" })], 1, [2, 4]);
    expect(r.filter((i) => i.dia === 2).map((i) => i.nombre)).toEqual(["Pan de prueba"]);
    expect(r.filter((i) => i.dia === 4)).toHaveLength(1);
    expect(r.filter((i) => i.dia === 3).map((i) => i.nombre)).toEqual(["Queda"]);
  });

  it("copiar un día sobre sí mismo no lo duplica ni lo borra", () => {
    expect(copiarDia([item()], 1, [1])).toEqual([item()]);
  });
});

describe("Requirement: Dieta de hoy en Nutrición", () => {
  const items = [item(), item({ momento: "almuerzo" }), item({ momento: "colacion" })];
  it("muestra la comida que sigue según la hora", () => {
    expect(comidaQueSigue(items, 8)).toBe("desayuno");
    expect(comidaQueSigue(items, 12)).toBe("almuerzo");
  });
  it("si no queda ninguna comida principal, la colación; sin colación, la última del día", () => {
    expect(comidaQueSigue(items, 17)).toBe("colacion");
    expect(comidaQueSigue([item(), item({ momento: "almuerzo" })], 22)).toBe("almuerzo");
    expect(comidaQueSigue([], 8)).toBeNull();
  });
  it("lunes es 1 y domingo 7", () => {
    expect(diaDeSemana("2026-12-14")).toBe(1);
    expect(diaDeSemana("2026-12-20")).toBe(7);
  });
});

describe("Requirement: Contenido de la dieta", () => {
  it("manda a la base solo lo que ella no calcula", () => {
    const [alimento] = itemsParaGuardar([item({ porcionId: "f7150000-0000-4000-8000-000000000002", cantidadPorciones: 2, nota: " Tostado " })]);
    expect(alimento).toEqual({
      dia: 1,
      momento: "desayuno",
      alimentoId: "f7150000-0000-4000-8000-000000000001",
      porcionId: "f7150000-0000-4000-8000-000000000002",
      cantidadPorciones: 2,
      nota: "Tostado",
    });
    const [suelto] = itemsParaGuardar([libre({ cantidadTexto: "a gusto" })]);
    expect(suelto).toEqual({ dia: 1, momento: "desayuno", nombre: "Ensalada", cantidadTexto: "a gusto" });
  });

  it("exige nombre, hasta 15 ítems por comida y 300 en total", () => {
    const base = { nombre: "Plan", indicaciones: "", items: [item()] };
    expect(dietaSchema.safeParse(base).success).toBe(true);
    expect(dietaSchema.safeParse({ ...base, nombre: "  " }).success).toBe(false);
    expect(dietaSchema.safeParse({ ...base, items: Array.from({ length: 16 }, () => item()) }).success).toBe(false);
  });

  it("lee la dieta del socio y también que no tiene", () => {
    expect(miDietaSchema.parse({ dieta: null, seguimiento: false }).dieta).toBeNull();
    const r = miDietaSchema.parse({
      seguimiento: true,
      dieta: { nombre: "Plan", indicaciones: null, publicadaEn: "2026-12-16T10:00:00+00:00", autor: "Lucía Ficticia", items: [item()] },
    });
    expect(r.dieta?.items).toHaveLength(1);
  });
});

describe("Requirement: Qué ve el nutricionista", () => {
  it("arma un resumen por día, con los días sin registro, y promedia solo los que tienen", () => {
    const comida = (fecha: string, kcal: number) => ({
      fecha,
      momento: "almuerzo" as const,
      momentoNombre: null,
      items: [{ nombre: "Milanesa", gramos: null, kcal, proteinasG: 1, carbohidratosG: 2, grasasG: 3 }],
    });
    const r = diasDelDiario([comida("2026-12-15", 500), comida("2026-12-13", 700)], [{ fecha: "2026-12-15", ml: 750 }], "2026-12-13", "2026-12-15");
    expect(r.dias.map((d) => d.fecha)).toEqual(["2026-12-15", "2026-12-14", "2026-12-13"]);
    expect(r.dias[0]?.aguaMl).toBe(750);
    expect(r.dias[1]?.conRegistro).toBe(false);
    expect(r.diasConRegistro).toBe(2);
    expect(r.promedio?.kcal).toBe(600);
  });
});
