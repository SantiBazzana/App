import { describe, expect, it } from "vitest";
import { edicionComidaSchema, errorDeRango, NOTA_COMIDA_MAXIMO, rangoDeFiltro } from "./galeria";

describe("rangoDeFiltro (C-30)", () => {
  it("todas las fechas no acota", () => {
    expect(rangoDeFiltro({ tipo: "todas" }, "2026-12-14")).toBeNull();
  });

  it("los últimos 7 y 30 días cuentan hoy", () => {
    expect(rangoDeFiltro({ tipo: "semana" }, "2026-12-14")).toEqual({ desde: "2026-12-08", hasta: "2026-12-14" });
    expect(rangoDeFiltro({ tipo: "mes" }, "2026-12-14")).toEqual({ desde: "2026-11-15", hasta: "2026-12-14" });
  });

  it("un rango propio se usa tal cual, con las dos puntas", () => {
    expect(rangoDeFiltro({ tipo: "rango", desde: "2026-12-01", hasta: "2026-12-14" }, "2026-12-14")).toEqual({
      desde: "2026-12-01",
      hasta: "2026-12-14",
    });
  });
});

describe("errorDeRango", () => {
  const HOY = "2026-12-14";

  it("acepta un rango válido, también de un solo día", () => {
    expect(errorDeRango("2026-12-01", "2026-12-14", HOY)).toBeNull();
    expect(errorDeRango("2026-12-14", "2026-12-14", HOY)).toBeNull();
  });

  it("rechaza fechas que no existen o faltan", () => {
    expect(errorDeRango(null, "2026-12-14", HOY)).toBe("invalida");
    expect(errorDeRango("2026-12-01", null, HOY)).toBe("invalida");
  });

  it("rechaza fechas posteriores a hoy", () => {
    expect(errorDeRango("2026-12-01", "2026-12-15", HOY)).toBe("futura");
  });

  it("rechaza el inicio después del final", () => {
    expect(errorDeRango("2026-12-10", "2026-12-01", HOY)).toBe("al_reves");
  });
});

describe("edicionComidaSchema", () => {
  it("normaliza la hora y recorta la nota", () => {
    expect(edicionComidaSchema.parse({ hora: "8:10", nota: "  Cumple de Ana " })).toEqual({ hora: "08:10", nota: "Cumple de Ana" });
  });

  it("vacío quiere decir sin hora y sin nota", () => {
    expect(edicionComidaSchema.parse({ hora: " ", nota: "  " })).toEqual({ hora: null, nota: null });
  });

  it.each(["25:10", "12:60", "1210", "12:5", "mediodía"])("rechaza la hora %s", (hora) => {
    expect(edicionComidaSchema.safeParse({ hora, nota: "" }).success).toBe(false);
  });

  it("acepta los extremos del día", () => {
    expect(edicionComidaSchema.parse({ hora: "0:00", nota: "" }).hora).toBe("00:00");
    expect(edicionComidaSchema.parse({ hora: "23:59", nota: "" }).hora).toBe("23:59");
  });

  it("la nota llega hasta 500 caracteres", () => {
    expect(edicionComidaSchema.safeParse({ hora: "", nota: "a".repeat(NOTA_COMIDA_MAXIMO) }).success).toBe(true);
    expect(edicionComidaSchema.safeParse({ hora: "", nota: "a".repeat(NOTA_COMIDA_MAXIMO + 1) }).success).toBe(false);
  });
});
