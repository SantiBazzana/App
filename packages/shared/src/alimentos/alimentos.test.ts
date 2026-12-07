import { describe, expect, it } from "vitest";
import { alimentoImportadoSchema, fueraDeMargen, normalizarTexto, type AlimentoImportado } from "./importacion";
import { alimentoDePlato, valoresDePlato, type Plato } from "./platos";
import { alimentosDeUsda, camposDeNutrientes, leerListaUsda, valoresDeUsda } from "./usda";

const arroz: AlimentoImportado = {
  fuente: "usda",
  fuenteRef: "168878",
  nombre: "Arroz blanco cocido",
  categoria: "cereales_y_derivados",
  sinonimos: [],
  kcal: 130,
  proteinas: 2.69,
  carbohidratos: 28.17,
  grasas: 0.28,
  fibra: 0.4,
  azucares: 0.05,
  sodioMg: 1,
  porciones: [
    { nombre: "taza", gramos: 160 },
    { nombre: "plato", gramos: 250 },
  ],
};

describe("Requirement: Datos válidos y coherentes antes de cargar", () => {
  it("acepta un alimento válido", () => {
    expect(alimentoImportadoSchema.safeParse(arroz).success).toBe(true);
  });

  it("Porción sin gramos: rechaza el alimento", () => {
    expect(alimentoImportadoSchema.safeParse({ ...arroz, porciones: [{ nombre: "taza", gramos: 0 }] }).success).toBe(false);
  });

  it("rechaza porciones repetidas sin acentos ni mayúsculas", () => {
    const r = alimentoImportadoSchema.safeParse({
      ...arroz,
      porciones: [
        { nombre: "Cucharón", gramos: 50 },
        { nombre: "cucharon", gramos: 60 },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("rechaza valores fuera de los rangos de la base, nombres vacíos y más de 10 sinónimos", () => {
    expect(alimentoImportadoSchema.safeParse({ ...arroz, grasas: 120 }).success).toBe(false);
    expect(alimentoImportadoSchema.safeParse({ ...arroz, kcal: 901 }).success).toBe(false);
    expect(alimentoImportadoSchema.safeParse({ ...arroz, nombre: "  " }).success).toBe(false);
    expect(alimentoImportadoSchema.safeParse({ ...arroz, sinonimos: Array.from({ length: 11 }, (_, i) => `s${i}`) }).success).toBe(false);
    expect(alimentoImportadoSchema.safeParse({ ...arroz, fuente: "usuario" }).success).toBe(false);
  });

  it("Macros incoherentes: informa los que se alejan más del 15 %, salvo excepciones", () => {
    const vino: AlimentoImportado = { ...arroz, fuenteRef: "1", nombre: "Vino tinto", kcal: 85, proteinas: 0.1, carbohidratos: 2.6, grasas: 0 };
    const raro: AlimentoImportado = { ...arroz, fuenteRef: "2", nombre: "Raro", kcal: 300, proteinas: 1, carbohidratos: 1, grasas: 1 };
    const fuera = fueraDeMargen([arroz, vino, raro], { "usda:1": "Alcohol: 7 kcal/g no entra en P·4 + C·4 + G·9" });
    expect(fuera.map((f) => f.nombre)).toEqual(["Raro"]);
    expect(fuera[0]?.diferenciaPorcentaje).toBeGreaterThan(15);
  });

  it("normaliza como la base: minúsculas, sin acentos y espacios simples", () => {
    expect(normalizarTexto("  Ñoquis   de PAPA ")).toBe("noquis de papa");
  });
});

const listaCsv = [
  "fdc_id,nombre,categoria,sinonimos,porciones",
  '168878,Arroz blanco cocido,cereales_y_derivados,arroz hervido,taza:160|plato:250',
  "171705,Palta,frutas,aguacate,unidad:150|cucharada:15",
].join("\n");

const nutrientCsv = [
  '"id","name","unit_name","nutrient_nbr","rank"',
  '"1003","Protein","G","203","600"',
  '"1004","Total lipid (fat)","G","204","800"',
  '"1005","Carbohydrate, by difference","G","205","1110"',
  '"1008","Energy","KCAL","208","300"',
  '"1062","Energy","kJ","268","400"',
  '"2047","Energy (Atwater General Factors)","KCAL","957","280"',
  '"1079","Fiber, total dietary","G","291","1200"',
  '"2000","Total Sugars","G","269","1510"',
  '"1093","Sodium, Na","MG","307","5800"',
].join("\n");

describe("Requirement: Catálogo de USDA elegido y en español", () => {
  it("lee la lista elegida con sinónimos y porciones", () => {
    const r = leerListaUsda(listaCsv);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valor).toEqual([
      { fdcId: "168878", nombre: "Arroz blanco cocido", categoria: "cereales_y_derivados", sinonimos: ["arroz hervido"], porciones: [{ nombre: "taza", gramos: 160 }, { nombre: "plato", gramos: 250 }] },
      { fdcId: "171705", nombre: "Palta", categoria: "frutas", sinonimos: ["aguacate"], porciones: [{ nombre: "unidad", gramos: 150 }, { nombre: "cucharada", gramos: 15 }] },
    ]);
  });

  it("informa filas con categoría inválida, porciones mal escritas o fdc_id repetido", () => {
    const r = leerListaUsda([
      "fdc_id,nombre,categoria,sinonimos,porciones",
      "1,Uno,inventada,,",
      "2,Dos,frutas,,taza",
      "3,Tres,frutas,,",
      "3,Tres otra vez,frutas,,",
    ].join("\n"));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errores.map((e) => [e.linea, e.motivo])).toEqual([
      [2, "CATEGORIA_INVALIDA"],
      [3, "PORCION_INVALIDA"],
      [5, "FDC_ID_REPETIDO"],
    ]);
  });

  it("toma los ids de nutrientes de nutrient.csv, con la energía en kcal por prioridad", () => {
    const campos = camposDeNutrientes(nutrientCsv);
    expect(campos.get("1008")).toEqual({ campo: "kcal", prioridad: 1 });
    expect(campos.get("2047")).toEqual({ campo: "kcal", prioridad: 2 });
    expect(campos.has("1062")).toBe(false); // kJ no
    expect(campos.get("1093")).toEqual({ campo: "sodioMg", prioridad: 1 });
  });

  it("reconoce los azúcares con los nombres de SR Legacy y de Foundation", () => {
    const campos = camposDeNutrientes(['"id","name","unit_name"', '"1063","Sugars, Total NLEA","G"', '"2000","Total Sugars","G"'].join("\n"));
    expect(campos.get("1063")).toEqual({ campo: "azucares", prioridad: 1 });
    expect(campos.get("2000")).toEqual({ campo: "azucares", prioridad: 2 });
  });

  it("arma los valores por 100 g con la energía de mayor prioridad y redondea", () => {
    const campos = camposDeNutrientes(nutrientCsv);
    const valores = valoresDeUsda(
      [
        { fdcId: "168878", nutrienteId: "2047", cantidad: 131 },
        { fdcId: "168878", nutrienteId: "1008", cantidad: 130.04 },
        { fdcId: "168878", nutrienteId: "1003", cantidad: 2.694 },
        { fdcId: "168878", nutrienteId: "1005", cantidad: 28.171 },
        { fdcId: "168878", nutrienteId: "1004", cantidad: 0.28 },
        { fdcId: "168878", nutrienteId: "1093", cantidad: 1.04 },
        { fdcId: "171705", nutrienteId: "2047", cantidad: 160 },
        { fdcId: "171705", nutrienteId: "1003", cantidad: 2 },
        { fdcId: "171705", nutrienteId: "1005", cantidad: 8.53 },
        { fdcId: "171705", nutrienteId: "1004", cantidad: 14.66 },
      ],
      campos,
    );
    expect(valores.get("168878")).toEqual({ kcal: 130, proteinas: 2.69, carbohidratos: 28.17, grasas: 0.28, fibra: null, azucares: null, sodioMg: 1 });
    expect(valores.get("171705")?.kcal).toBe(160);
  });

  it("las grasas puras quedan en el tope de 900 kcal por 100 g del catálogo (USDA informa 902)", () => {
    const campos = camposDeNutrientes(nutrientCsv);
    const valores = valoresDeUsda(
      [
        { fdcId: "171401", nutrienteId: "1008", cantidad: 902 },
        { fdcId: "171401", nutrienteId: "1003", cantidad: 0 },
        { fdcId: "171401", nutrienteId: "1005", cantidad: 0 },
        { fdcId: "171401", nutrienteId: "1004", cantidad: 100 },
      ],
      campos,
    );
    expect(valores.get("171401")?.kcal).toBe(900);
  });

  it("une la lista con los valores; si a uno le faltan valores obligatorios, lo informa", () => {
    const lista = leerListaUsda(listaCsv);
    if (!lista.ok) throw new Error("lista inválida");
    const valores = new Map([["168878", { kcal: 130, proteinas: 2.69, carbohidratos: 28.17, grasas: 0.28, fibra: null, azucares: null, sodioMg: 1 }]]);
    const r = alimentosDeUsda(lista.valor, valores);
    expect(r.alimentos.map((a) => [a.fuente, a.fuenteRef, a.nombre])).toEqual([["usda", "168878", "Arroz blanco cocido"]]);
    expect(r.sinValores).toEqual(["171705"]);
  });
});

const valoresPorFdc = new Map([
  ["carne", { kcal: 150, proteinas: 21, carbohidratos: 0, grasas: 7 }],
  ["pan", { kcal: 400, proteinas: 13, carbohidratos: 72, grasas: 5 }],
  ["aceite", { kcal: 884, proteinas: 0, carbohidratos: 0, grasas: 100 }],
]);

const milanesa: Plato = {
  clave: "milanesa-de-carne-frita",
  nombre: "Milanesa de carne frita",
  sinonimos: ["milanga"],
  receta: { url: "https://ejemplo.test/receta", consultada: "2026-12-07" },
  ingredientes: [
    { fdcId: "carne", gramos: 400 },
    { fdcId: "pan", gramos: 60 },
    { fdcId: "aceite", gramos: 40 },
  ],
  pesoFinalG: 400,
  porciones: [{ nombre: "unidad", gramos: 180 }],
};

describe("Requirement: Comidas típicas calculadas desde su receta", () => {
  it("Merma de cocción: totales de los ingredientes ÷ peso final × 100", () => {
    // Totales: kcal 600 + 240 + 353.6 = 1193.6; P 84 + 7.8 = 91.8; C 43.2; G 28 + 3 + 40 = 71.
    const r = valoresDePlato(milanesa, valoresPorFdc);
    expect(r).toEqual({ ok: true, valor: { kcal: 298.4, proteinas: 22.95, carbohidratos: 10.8, grasas: 17.75 } });
  });

  it("sin peso final, usa la suma de los ingredientes", () => {
    const r = valoresDePlato({ ...milanesa, pesoFinalG: undefined }, valoresPorFdc);
    expect(r.ok && r.valor.kcal).toBe(238.7); // 1193.6 / 500 × 100
  });

  it("Ingrediente inexistente: falla y nombra el ingrediente", () => {
    const r = valoresDePlato({ ...milanesa, ingredientes: [{ fdcId: "queso", gramos: 50 }] }, valoresPorFdc);
    expect(r).toEqual({ ok: false, codigo: "INGREDIENTE_INEXISTENTE:queso" });
  });

  it("Receta citada: el alimento queda con fuente plataforma y referencia plato:<clave>", () => {
    const r = alimentoDePlato(milanesa, valoresPorFdc);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valor).toMatchObject({
      fuente: "plataforma",
      fuenteRef: "plato:milanesa-de-carne-frita",
      categoria: "comidas_preparadas",
      sinonimos: ["milanga"],
      fibra: null,
      porciones: [{ nombre: "unidad", gramos: 180 }],
    });
  });
});
