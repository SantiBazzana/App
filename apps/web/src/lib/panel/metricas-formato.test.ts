import { describe, expect, it } from "vitest";
import { conSigno, diaMes, escalaDelEje, fechaCorta, filtrosDeMetricas, franja, urlDeMetricas, urlDeRiesgo } from "./metricas-formato";

const SEDE = "c0000000-0000-4000-8000-000000000001";

describe("fechas y números", () => {
  it("día y mes sin ceros, y fecha completa", () => {
    expect(diaMes("2026-09-05")).toBe("5/9");
    expect(fechaCorta("2026-01-03")).toBe("3/1/2026");
  });

  it("franja de dos horas", () => {
    expect(franja(18)).toBe("18 a 20");
    expect(franja(22)).toBe("22 a 24");
  });

  it("diferencia con la semana anterior", () => {
    expect(conSigno(13)).toBe("13 más que la anterior");
    expect(conSigno(-4)).toBe("4 menos que la anterior");
    expect(conSigno(0)).toBe("igual que la anterior");
  });

  it("el eje arranca en cero, va en pasos redondos y cubre el máximo", () => {
    expect(escalaDelEje(184)).toEqual([0, 50, 100, 150, 200]);
    expect(escalaDelEje(3)).toEqual([0, 1, 2, 3, 4]);
    expect(escalaDelEje(0)).toEqual([0, 1, 2, 3, 4]);
    expect(escalaDelEje(478).at(-1)).toBeGreaterThanOrEqual(478);
  });
});

describe("filtros en la URL", () => {
  it("toma solo valores válidos", () => {
    expect(filtrosDeMetricas({ sede: SEDE, tramo: "mas_de_60", ver: "100" })).toEqual({ sedeId: SEDE, tramo: "mas_de_60", hasta: 100 });
    expect(filtrosDeMetricas({ sede: "x", tramo: "otro", ver: "nada" })).toEqual({ sedeId: null, tramo: null, hasta: 50 });
    expect(filtrosDeMetricas({ ver: "9999" }).hasta).toBe(2000);
  });

  it("arma las rutas conservando los filtros", () => {
    expect(urlDeMetricas("norte", null)).toBe("/panel/norte/metricas");
    expect(urlDeMetricas("norte", SEDE)).toBe(`/panel/norte/metricas?sede=${SEDE}`);
    expect(urlDeRiesgo("norte")).toBe("/panel/norte/metricas/riesgo");
    expect(urlDeRiesgo("norte", { sedeId: SEDE, tramo: "hasta_30", hasta: 100 })).toBe(
      `/panel/norte/metricas/riesgo?sede=${SEDE}&tramo=hasta_30&ver=100`,
    );
  });
});
