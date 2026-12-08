import { camposDeAlimento, camposVacios, validarAlimento, validarReceta, type CamposAlimento } from "./propios";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const campos = (extra: Partial<CamposAlimento> = {}): CamposAlimento => ({
  ...camposVacios(),
  nombre: "Alfajor de maicena",
  porcionNombre: "unidad",
  porcionGramos: "50",
  kcal: "230",
  proteinas: "3",
  carbohidratos: "33",
  grasas: "10",
  ...extra,
});

describe("Requirement: Alimento propio por porción de referencia", () => {
  it("por defecto la porción es 100 g", () => {
    expect(camposVacios()).toMatchObject({ porcionNombre: "100 g", porcionGramos: "100" });
  });

  it("Valores de la etiqueta — 230 kcal en una unidad de 50 g se guardan como 460 cada 100 g", () => {
    const v = validarAlimento(campos());
    expect(v.errores).toEqual({});
    expect(v.datos).toEqual({
      nombre: "Alfajor de maicena",
      kcal100g: 460,
      proteinas100g: 6,
      carbohidratos100g: 66,
      grasas100g: 20,
      porcion: { nombre: "unidad", gramos: 50 },
    });
  });

  it("acepta coma decimal y los opcionales; manda el id al editar", () => {
    const v = validarAlimento(campos({ porcionGramos: "12,5", kcal: "50", proteinas: "0,5", carbohidratos: "11", grasas: "0,4", fibra: "1", sodio: "20", marca: " Marca de prueba " }), "a1");
    expect(v.datos).toMatchObject({ id: "a1", marca: "Marca de prueba", kcal100g: 400, fibra100g: 8, sodioMg100g: 160, porcion: { gramos: 12.5 } });
    expect(v.datos).not.toHaveProperty("azucares100g");
  });

  it("Fuera de los límites — 100 kcal en 10 g superan las 900 kcal cada 100 g y no se guarda", () => {
    const v = validarAlimento(campos({ porcionGramos: "10", kcal: "100", proteinas: "2,5", carbohidratos: "2", grasas: "8,5" }));
    expect(v.datos).toBeNull();
    expect(v.errorLimite).toBe("Son 1.000 kcal cada 100 g y el máximo es 900. Revisá el peso de la porción.");
    expect(v.errores).toHaveProperty("kcal");
    expect(v.errores).toHaveProperty("porcionGramos");
  });

  it("campos obligatorios y números inválidos", () => {
    const v = validarAlimento(campos({ nombre: " ", porcionNombre: "", porcionGramos: "0", kcal: "", grasas: "x" }));
    expect(Object.keys(v.errores).sort()).toEqual(["grasas", "kcal", "nombre", "porcionGramos", "porcionNombre"]);
    expect(v.datos).toBeNull();
  });
});

describe("Requirement: Aviso de kcal y macros", () => {
  it("Diferencia grande — 300 kcal con 10, 20 y 5 g avisa y deja guardar", () => {
    const v = validarAlimento(campos({ porcionGramos: "60", kcal: "300", proteinas: "10", carbohidratos: "20", grasas: "5" }));
    expect(v.advertencia).toMatchObject({ advertir: true, kcalEsperadas: 165 });
    expect(v.datos).not.toBeNull();
  });

  it("sin diferencia, sin aviso", () => {
    expect(validarAlimento(campos()).advertencia?.advertir).toBe(false);
  });
});

describe("editar: del alimento guardado a los campos de su porción", () => {
  it("vuelve a los valores de la porción", () => {
    const c = camposDeAlimento({
      id: "a1",
      nombre: "Alfajor de maicena",
      marca: null,
      kcal100g: 460,
      proteinas100g: 6,
      carbohidratos100g: 66,
      grasas100g: 20,
      fibra100g: 2,
      azucares100g: null,
      sodioMg100g: null,
      porcion: { id: "p1", nombre: "unidad", gramos: 50 },
    });
    expect(c).toMatchObject({ porcionNombre: "unidad", porcionGramos: "50", kcal: "230", proteinas: "3", carbohidratos: "33", grasas: "10", fibra: "1", azucares: "" });
  });
});

describe("Requirement: Receta con ingredientes y porciones", () => {
  const ing = (alimentoId: string, kcal100g: number, gramos: string) => ({ alimentoId, nombre: alimentoId, kcal100g, proteinas100g: 0, carbohidratos100g: 0, grasas100g: 0, gramos });

  it("Valores por porción — 400 g de 100 kcal y 200 g de 50 kcal en 4 porciones: 150 g y 125 kcal", () => {
    const v = validarReceta("Guiso", 4, [ing("a", 100, "400"), ing("b", 50, "200")]);
    expect(v.totales).toMatchObject({ gramosPorcion: 150, kcal: 125 });
    expect(v.datos).toEqual({ nombre: "Guiso", porciones: 4, ingredientes: [{ alimentoId: "a", gramos: 400 }, { alimentoId: "b", gramos: 200 }] });
  });

  it("Receta sin ingredientes — falta al menos uno y no se guarda", () => {
    const v = validarReceta("Guiso", 4, []);
    expect(v.errorIngredientes).toBe("Agregá al menos un ingrediente.");
    expect(v.datos).toBeNull();
  });

  it("gramos inválidos y nombre vacío", () => {
    const v = validarReceta(" ", 2, [ing("a", 100, "0"), ing("b", 50, "20000")], "r1");
    expect(v.errorNombre).not.toBeNull();
    expect(v.gramosInvalidos).toEqual([0, 1]);
    expect(v.datos).toBeNull();
  });
});

describe("campos editables", () => {
  it("sin separador de miles, para poder releerlos", () => {
    const c = camposDeAlimento({
      id: "a1",
      nombre: "Caldo",
      marca: null,
      kcal100g: 10,
      proteinas100g: 0,
      carbohidratos100g: 1,
      grasas100g: 0,
      fibra100g: null,
      azucares100g: null,
      sodioMg100g: 1000,
      porcion: { id: "p1", nombre: "taza", gramos: 240 },
    });
    expect(c.sodio).toBe("2400");
    expect(validarAlimento(c).datos?.sodioMg100g).toBe(1000);
  });
});
