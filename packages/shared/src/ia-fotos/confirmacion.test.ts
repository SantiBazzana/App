import { describe, expect, it } from "vitest";
import type { ResultadoAnalisisIa } from "./analisis";
import {
  conGramos,
  itemDeAlimento,
  itemsDelResultado,
  itemsParaConfirmar,
  preguntasPendientes,
  totalesDelPlato,
} from "./confirmacion";

const PAN = "a0000000-0000-4000-8000-000000000001";

const resultado: ResultadoAnalisisIa = {
  version: 1,
  sin_alimentos: false,
  alimentos: [
    {
      nombre: "Puré de papas",
      nombre_detectado: "puré",
      gramos: 200,
      confianza: 0.9,
      fuente: "base",
      alimento_id: PAN,
      kcal: 300,
      proteinas: 6,
      carbohidratos: 40,
      grasas: 12,
      modelo: { kcal: 280, proteinas: 5, carbohidratos: 38, grasas: 11 },
    },
    {
      nombre: "salsa de la casa",
      nombre_detectado: "salsa de la casa",
      gramos: 30,
      confianza: 0.555,
      fuente: "modelo",
      alimento_id: null,
      kcal: 22,
      proteinas: 0.5,
      carbohidratos: 2,
      grasas: 1.4,
      modelo: { kcal: 22, proteinas: 0.5, carbohidratos: 2, grasas: 1.4 },
    },
  ],
  preguntas: [
    { clave: "aceite_manteca", destacada: true },
    { clave: "salsas_aderezos", destacada: false },
    { clave: "azucar_bebidas", destacada: false },
  ],
};

describe("borrador del plato (C-29)", () => {
  it("arma un ítem por alimento detectado, marcando los estimados", () => {
    const items = itemsDelResultado(resultado);
    expect(items.map((i) => [i.nombre, i.gramos, i.kcal, i.estimado])).toEqual([
      ["Puré de papas", 200, 300, false],
      ["salsa de la casa", 30, 22, true],
    ]);
    expect(new Set(items.map((i) => i.clave)).size).toBe(2);
  });

  it("recalcula kcal y macros en proporción a los gramos", () => {
    const [pure] = itemsDelResultado(resultado);
    expect(conGramos(pure!, 100)).toMatchObject({ gramos: 100, kcal: 150, proteinas: 3, carbohidratos: 20, grasas: 6 });
  });

  it("no acumula redondeos: se escala siempre desde lo detectado", () => {
    const [, salsa] = itemsDelResultado(resultado);
    const ida = conGramos(conGramos(salsa!, 7), 30);
    expect(ida).toMatchObject({ kcal: 22, proteinas: 0.5, carbohidratos: 2, grasas: 1.4 });
  });

  it.each([0, -1, 5001, Number.NaN])("rechaza %s gramos", (gramos) => {
    const [pure] = itemsDelResultado(resultado);
    expect(() => conGramos(pure!, gramos)).toThrow();
  });

  it("suma un alimento de la base desde sus valores por 100 g", () => {
    const item = itemDeAlimento("nuevo", { id: PAN, nombre: "Pan", kcal100g: 260, proteinas100g: 9, carbohidratos100g: 55, grasas100g: 3 }, 60);
    expect(item).toMatchObject({ nombre: "Pan", gramos: 60, kcal: 156, proteinas: 5.4, estimado: false, confianza: null });
    expect(conGramos(item, 120).kcal).toBe(312);
  });

  it("totaliza lo que queda en la lista", () => {
    expect(totalesDelPlato(itemsDelResultado(resultado))).toEqual({ kcal: 322, proteinas: 6.5, carbohidratos: 42, grasas: 13.4 });
    expect(totalesDelPlato([])).toEqual({ kcal: 0, proteinas: 0, carbohidratos: 0, grasas: 0 });
  });

  it("manda a confirmar: la base por id, los estimados con sus valores y los sumados sin confianza", () => {
    const [pure, salsa] = itemsDelResultado(resultado);
    const pan = itemDeAlimento("n", { id: PAN, nombre: "Pan", kcal100g: 260, proteinas100g: 9, carbohidratos100g: 55, grasas100g: 3 }, 60);
    expect(itemsParaConfirmar([pure!, salsa!, pan])).toEqual([
      { alimentoId: PAN, gramos: 200, confianza: 0.9 },
      { nombre: "salsa de la casa", gramos: 30, kcal: 22, proteinas: 0.5, carbohidratos: 2, grasas: 1.4, confianza: 0.56 },
      { alimentoId: PAN, gramos: 60 },
    ]);
  });

  it("cuenta las preguntas sin responder (RN-IA-06)", () => {
    expect(preguntasPendientes(resultado.preguntas, {})).toBe(3);
    expect(preguntasPendientes(resultado.preguntas, { aceite_manteca: false, azucar_bebidas: true })).toBe(1);
  });
});
