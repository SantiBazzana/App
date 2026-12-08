jest.mock("@/lib/supabase", () => ({ supabase: {} }));

// eslint-disable-next-line import/first
import { aguaDesdeServidor, itemsDesdeServidor, mensajeDeDiario, textoCantidad, textoPorcionNombrada, type ItemDiario } from "./diario";

describe("lib/diario — ítems del día desde la base", () => {
  it("aplana las comidas del día en ítems con su momento, en orden de carga", () => {
    const items = itemsDesdeServidor([
      {
        id: "c2",
        momento: "almuerzo",
        item_registro_comida: [
          { id: "i3", nombre: "Ensalada mixta", kcal: 102.6, proteinas_g: 1.9, carbohidratos_g: 8.9, grasas_g: 7, alimento_id: "a3", receta_id: null, porcion_id: "p3", cantidad_porciones: 1, gramos: 200, origen: "manual", creado_en: "2026-12-07T15:01:00Z", porcion_alimento: { nombre: "plato" } },
          { id: "i2", nombre: "Milanesa de carne frita", kcal: 461.3, proteinas_g: 30.6, carbohidratos_g: 20.7, grasas_g: 27.7, alimento_id: "a2", receta_id: null, porcion_id: "p2", cantidad_porciones: 1, gramos: 150, origen: "manual", creado_en: "2026-12-07T15:00:00Z", porcion_alimento: { nombre: "unidad" } },
        ],
      },
      {
        id: "c1",
        momento: "merienda",
        item_registro_comida: [
          { id: "i1", nombre: "Alfajor del kiosco", kcal: 250, proteinas_g: 0, carbohidratos_g: 0, grasas_g: 0, alimento_id: null, receta_id: null, porcion_id: null, cantidad_porciones: null, gramos: null, origen: "rapida", creado_en: "2026-12-07T18:00:00Z", porcion_alimento: null },
        ],
      },
    ]);
    expect(items.map((i) => [i.id, i.momento, i.porcionNombre])).toEqual([
      ["i2", "almuerzo", "unidad"],
      ["i3", "almuerzo", "plato"],
      ["i1", "merienda", null],
    ]);
    expect(items[0]).toMatchObject({ comidaId: "c2", kcal: 461.3, proteinasG: 30.6, cantidadPorciones: 1, gramos: 150, origen: "manual" });
  });

  it("suma las tomas de agua del día y recuerda la última para quitarla", () => {
    expect(aguaDesdeServidor([
      { id: "w1", ml: 250, creado_en: "2026-12-07T09:00:00Z" },
      { id: "w2", ml: 250, creado_en: "2026-12-07T12:00:00Z" },
    ])).toEqual({ totalMl: 500, ultimaId: "w2" });
    expect(aguaDesdeServidor([])).toEqual({ totalMl: 0, ultimaId: null });
  });
});

describe("lib/diario — texto de la cantidad", () => {
  const base: Pick<ItemDiario, "porcionNombre" | "cantidadPorciones" | "gramos" | "origen"> = { porcionNombre: "taza", cantidadPorciones: 1, gramos: 244, origen: "manual" };
  it("porción casera con sus gramos", () => {
    expect(textoCantidad(base)).toBe("1 taza · 244 g");
    expect(textoCantidad({ ...base, porcionNombre: "unidad", cantidadPorciones: 1.5, gramos: 225 })).toBe("1½ unidad · 225 g");
    expect(textoCantidad({ ...base, porcionNombre: "porción", cantidadPorciones: 2, gramos: 380 })).toBe("2 porción · 380 g");
  });
  it("solo gramos, y carga rápida", () => {
    expect(textoCantidad({ ...base, porcionNombre: null, cantidadPorciones: null, gramos: 180 })).toBe("180 g");
    expect(textoCantidad({ porcionNombre: null, cantidadPorciones: null, gramos: null, origen: "rapida" })).toBe("Carga rápida");
  });
  it("porción cuyo nombre ya trae un número (alimentos propios, C-24): sin número doble ni gramos repetidos", () => {
    expect(textoCantidad({ ...base, porcionNombre: "100 g", cantidadPorciones: 1, gramos: 100 })).toBe("100 g");
    expect(textoCantidad({ ...base, porcionNombre: "100 g", cantidadPorciones: 2, gramos: 200 })).toBe("2 × 100 g · 200 g");
    expect(textoCantidad({ ...base, porcionNombre: "1 unidad", cantidadPorciones: 1, gramos: 40 })).toBe("1 unidad · 40 g");
    expect(textoPorcionNombrada(1.5, "1 unidad", 60)).toBe("1½ × 1 unidad · 60 g");
    expect(textoPorcionNombrada(1, "taza", 244)).toBe("1 taza · 244 g");
  });
});

describe("lib/diario — errores", () => {
  it("traduce los códigos conocidos y usa uno genérico para el resto", () => {
    expect(mensajeDeDiario("SIN_CONEXION")).toMatch(/conexión/i);
    expect(mensajeDeDiario("ALIMENTO_NO_PERMITIDO")).toMatch(/alimento/i);
    expect(mensajeDeDiario("cualquier cosa")).toMatch(/No pudimos guardar/);
  });
});
