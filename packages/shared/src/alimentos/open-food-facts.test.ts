import { describe, expect, it } from "vitest";
import { mapearProductoOpenFoodFacts, type ProductoOpenFoodFacts } from "./open-food-facts";

// Respuestas reales de https://world.openfoodfacts.org/api/v2/product/{código} (2026-12-15), recortadas.
const CREMA_COMPLETA: ProductoOpenFoodFacts = {
  code: "7790742014122",
  brands: "MASTELLONE HNOS. S.A.",
  categories_tags: [],
  generic_name_es: "",
  product_name: "Crema serenísima Batir 520 3263376",
  product_name_es: "Crema serenísima Batir 520 3263376",
  serving_quantity: 15,
  serving_quantity_unit: "ml",
  nutriments: {
    "energy-kcal_100g": 340,
    "energy-kj_100g": 1332,
    proteins_100g: 0,
    carbohydrates_100g: 0,
    fat_100g: 36,
    salt_100g: 0.103333333333333,
    sodium_100g: 0.0413333333333333,
  },
};

const GELATINA_SIN_TABLA: ProductoOpenFoodFacts = {
  code: "7790580143701",
  product_name: "Gelatina uva - Arcor",
};

describe("mapearProductoOpenFoodFacts", () => {
  it("mapea un producto real con la tabla completa", () => {
    const p = mapearProductoOpenFoodFacts(CREMA_COMPLETA);
    expect(p).toMatchObject({
      codigo: "7790742014122",
      nombre: "Crema serenísima Batir 520 3263376",
      marca: "MASTELLONE HNOS. S.A.",
      categoria: "otros",
      kcal100g: 340,
      proteinas100g: 0,
      carbohidratos100g: 0,
      grasas100g: 36,
      sodioMg100g: 41.3,
      porcion: { nombre: "porción", gramos: 15 },
      completo: true,
      faltan: [],
    });
  });

  it("marca como incompleto un producto real sin tabla y dice qué falta", () => {
    const p = mapearProductoOpenFoodFacts(GELATINA_SIN_TABLA);
    expect(p.completo).toBe(false);
    expect(p.nombre).toBe("Gelatina uva - Arcor");
    expect(p.kcal100g).toBeNull();
    expect(p.faltan).toEqual(["kcal", "proteinas", "carbohidratos", "grasas"]);
    expect(p.porcion).toBeNull();
  });

  it("calcula las kcal desde los kJ si no vienen en kcal", () => {
    const p = mapearProductoOpenFoodFacts({
      code: "7790000000001",
      product_name: "Galletitas",
      nutriments: { "energy-kj_100g": 1674, proteins_100g: 7, carbohydrates_100g: 70, fat_100g: 12 },
    });
    expect(p.kcal100g).toBe(400.1);
    expect(p.completo).toBe(true);
  });

  it("toma el sodio de la sal si no viene el sodio", () => {
    const p = mapearProductoOpenFoodFacts({
      code: "1",
      product_name: "Snack",
      nutriments: { "energy-kcal_100g": 500, proteins_100g: 6, carbohydrates_100g: 55, fat_100g: 28, salt_100g: 1.25 },
    });
    expect(p.sodioMg100g).toBe(500);
  });

  it("prefiere el nombre en español, después el genérico y después el nombre general", () => {
    const base = { code: "1", nutriments: {} };
    expect(mapearProductoOpenFoodFacts({ ...base, product_name: "Cookies", product_name_es: "Galletitas" }).nombre).toBe("Galletitas");
    expect(mapearProductoOpenFoodFacts({ ...base, product_name: "", generic_name_es: "Yogur" }).nombre).toBe("Yogur");
    expect(mapearProductoOpenFoodFacts({ ...base, product_name: "Cookies" }).nombre).toBe("Cookies");
    expect(mapearProductoOpenFoodFacts(base).nombre).toBeNull();
  });

  it("recorta el nombre a 120 caracteres y usa la primera marca, hasta 80", () => {
    const p = mapearProductoOpenFoodFacts({ code: "1", product_name: "a".repeat(200), brands: ` ${"b".repeat(100)} , Otra` });
    expect(p.nombre).toHaveLength(120);
    expect(p.marca).toHaveLength(80);
    expect(mapearProductoOpenFoodFacts({ code: "1", brands: "Arcor, Bagley" }).marca).toBe("Arcor");
  });

  it("trata como faltante un valor fuera de los rangos de la base", () => {
    const p = mapearProductoOpenFoodFacts({
      code: "1",
      product_name: "Raro",
      nutriments: { "energy-kcal_100g": 1200, proteins_100g: 5, carbohydrates_100g: 120, fat_100g: 10 },
    });
    expect(p.completo).toBe(false);
    expect(p.kcal100g).toBeNull();
    expect(p.carbohidratos100g).toBeNull();
    expect(p.proteinas100g).toBe(5);
    expect(p.faltan).toEqual(["kcal", "carbohidratos"]);
  });

  it("acepta números como texto, que es como a veces llegan", () => {
    const p = mapearProductoOpenFoodFacts({
      code: "1",
      product_name: "Pan",
      serving_quantity: "30",
      serving_quantity_unit: "g",
      nutriments: { "energy-kcal_100g": "250", proteins_100g: "9", carbohydrates_100g: "49", fat_100g: "3" },
    });
    expect(p.completo).toBe(true);
    expect(p.porcion).toEqual({ nombre: "porción", gramos: 30 });
  });

  it("ignora porciones que no son gramos ni mililitros, o fuera de 1 a 2000", () => {
    const con = (cantidad: unknown, unidad: unknown) =>
      mapearProductoOpenFoodFacts({ code: "1", serving_quantity: cantidad as number, serving_quantity_unit: unidad as string }).porcion;
    expect(con(30, "g")).toEqual({ nombre: "porción", gramos: 30 });
    expect(con(200, "ml")).toEqual({ nombre: "porción", gramos: 200 });
    expect(con(2, "oz")).toBeNull();
    expect(con(0, "g")).toBeNull();
    expect(con(5000, "g")).toBeNull();
    expect(con(undefined, undefined)).toBeNull();
  });

  it("elige la categoría de la base según las etiquetas de Open Food Facts", () => {
    const cat = (tags: string[]) => mapearProductoOpenFoodFacts({ code: "1", categories_tags: tags }).categoria;
    expect(cat(["en:dairies", "en:yogurts"])).toBe("lacteos");
    expect(cat(["en:beverages", "en:sodas"])).toBe("bebidas");
    expect(cat(["en:snacks", "en:biscuits"])).toBe("snacks");
    expect(cat(["en:chocolates"])).toBe("azucares_y_dulces");
    expect(cat(["en:cereals-and-their-products"])).toBe("cereales_y_derivados");
    expect(cat(["en:vegetable-oils"])).toBe("grasas_y_aceites");
    expect(cat(["en:meats"])).toBe("carnes");
    expect(cat(["en:algo-que-no-conocemos"])).toBe("otros");
    expect(cat([])).toBe("otros");
  });
});
