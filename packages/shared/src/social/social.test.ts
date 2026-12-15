import { describe, expect, it } from "vitest";
import {
  aliasSocialSchema,
  feedSchema,
  itemFeedSchema,
  MIN_BUSQUEDA_SOCIAL,
  perfilPropioSchema,
  vistaPreviaSchema,
} from "./index";

const entrenamiento = { fecha: "2026-12-10", duracionS: 3480, ejercicios: 6, series: 18, volumenKg: 4320, records: 2 };
const item = {
  id: "a4600000-0000-4000-8000-000000000001",
  perfil_id: "a4600000-0000-4000-8000-000000000002",
  alias: "Toro.83",
  mia: false,
  tipo: "entrenamiento",
  datos: entrenamiento,
  creado_en: "2026-12-10T19:00:00.123456+00:00",
};

describe("alias social", () => {
  it("usa el formato del alias de los desafíos", () => {
    expect(aliasSocialSchema.parse("  Toro.83 ")).toBe("Toro.83");
    expect(aliasSocialSchema.safeParse("ab").success).toBe(false);
    expect(aliasSocialSchema.safeParse("toro@83").success).toBe(false);
  });

  it("se busca desde 3 letras", () => {
    expect(MIN_BUSQUEDA_SOCIAL).toBe(3);
  });
});

describe("publicaciones", () => {
  it("lee un entrenamiento del feed en camelCase", () => {
    expect(itemFeedSchema.parse(item)).toMatchObject({ perfilId: item.perfil_id, mia: false, tipo: "entrenamiento", datos: entrenamiento });
  });

  it("lee un logro", () => {
    const r = itemFeedSchema.parse({ ...item, tipo: "logro", datos: { clave: "sesiones_10", ganadoEl: "2026-12-03" } });
    expect(r.tipo === "logro" && r.datos.clave).toBe("sesiones_10");
  });

  it("rechaza datos que no son de su tipo", () => {
    expect(itemFeedSchema.safeParse({ ...item, tipo: "logro" }).success).toBe(false);
  });

  it("descarta lo que no está en la lista cerrada de campos", () => {
    const r = itemFeedSchema.parse({ ...item, datos: { ...entrenamiento, titulo: "Pierna con Juan" } });
    expect(r.datos).not.toHaveProperty("titulo");
  });

  it("ignora del feed un tipo que la app no conoce", () => {
    expect(feedSchema.parse([item, { ...item, tipo: "foto", datos: {} }])).toHaveLength(1);
  });

  it("la vista previa dice si ya está publicada", () => {
    const r = vistaPreviaSchema.parse({ tipo: "entrenamiento", datos: entrenamiento, publicacionId: null });
    expect(r.publicacionId).toBeNull();
  });
});

describe("perfil propio", () => {
  it("es null si no está activo", () => {
    expect(perfilPropioSchema.parse(null)).toBeNull();
  });
});
