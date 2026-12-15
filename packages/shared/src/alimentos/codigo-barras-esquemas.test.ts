import { describe, expect, it } from "vitest";
import { pedidoBuscarCodigoSchema, respuestaBuscarCodigoSchema } from "./codigo-barras-esquemas";

const ID = "11111111-1111-4111-8111-111111111111";

describe("pedidoBuscarCodigoSchema", () => {
  it("pide la cadena y un código en texto", () => {
    expect(pedidoBuscarCodigoSchema.safeParse({ gimnasio_id: ID, codigo: "7790580143701" }).success).toBe(true);
    expect(pedidoBuscarCodigoSchema.safeParse({ gimnasio_id: "no", codigo: "7790580143701" }).success).toBe(false);
    expect(pedidoBuscarCodigoSchema.safeParse({ gimnasio_id: ID, codigo: 7790580143701 }).success).toBe(false);
    expect(pedidoBuscarCodigoSchema.safeParse({ gimnasio_id: ID, codigo: "" }).success).toBe(false);
  });
});

describe("respuestaBuscarCodigoSchema", () => {
  it("acepta un alimento encontrado con su origen", () => {
    const r = respuestaBuscarCodigoSchema.parse({ estado: "encontrado", alimento_id: ID, origen: "open_food_facts" });
    expect(r.estado).toBe("encontrado");
  });

  it("acepta un incompleto con el borrador para precargar", () => {
    const r = respuestaBuscarCodigoSchema.parse({
      estado: "incompleto",
      borrador: {
        codigo: "7790742000019",
        nombre: "Dulce de leche",
        marca: null,
        categoria: "azucares_y_dulces",
        kcal100g: 315,
        proteinas100g: 6.8,
        carbohidratos100g: 55,
        grasas100g: null,
        fibra100g: null,
        azucares100g: null,
        sodioMg100g: null,
        porcion: null,
        faltan: ["grasas"],
      },
    });
    expect(r.estado === "incompleto" && r.borrador.faltan).toEqual(["grasas"]);
  });

  it("acepta no encontrado y no disponible, y rechaza un estado desconocido", () => {
    expect(respuestaBuscarCodigoSchema.safeParse({ estado: "no_encontrado" }).success).toBe(true);
    expect(respuestaBuscarCodigoSchema.safeParse({ estado: "no_disponible" }).success).toBe(true);
    expect(respuestaBuscarCodigoSchema.safeParse({ estado: "raro" }).success).toBe(false);
    expect(respuestaBuscarCodigoSchema.safeParse({ estado: "encontrado", alimento_id: ID, origen: "otro" }).success).toBe(false);
  });
});

describe("tope de consultas", () => {
  it("vale lo mismo que la base (privado.tope_consultas_codigo_barras y su ventana)", async () => {
    const { TOPE_CONSULTAS_CODIGO_BARRAS, VENTANA_CONSULTAS_CODIGO_BARRAS_MINUTOS } = await import("./codigo-barras-esquemas");
    expect(TOPE_CONSULTAS_CODIGO_BARRAS).toBe(30);
    expect(VENTANA_CONSULTAS_CODIGO_BARRAS_MINUTOS).toBe(10);
  });
});
