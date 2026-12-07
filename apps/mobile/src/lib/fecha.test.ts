import { enmascararFecha, fechaCorta, fechaLarga, fechaTipeadaAIso, hoyIso } from "./fecha";

describe("fecha de nacimiento tipeada", () => {
  it("convierte DD/MM/AAAA a ISO", () => {
    expect(fechaTipeadaAIso("15/01/1996")).toBe("1996-01-15");
  });

  it("rechaza fechas que no existen o mal escritas", () => {
    expect(fechaTipeadaAIso("31/02/1996")).toBeNull();
    expect(fechaTipeadaAIso("1996-01-15")).toBeNull();
    expect(fechaTipeadaAIso("15/1/1996")).toBeNull();
  });

  it("agrega las barras mientras se escribe", () => {
    expect(enmascararFecha("15")).toBe("15");
    expect(enmascararFecha("1501")).toBe("15/01");
    expect(enmascararFecha("15011996")).toBe("15/01/1996");
    expect(enmascararFecha("15/01/19967")).toBe("15/01/1996");
  });

  it("hoy en formato ISO", () => {
    expect(hoyIso(new Date(2026, 11, 1, 10, 0))).toBe("2026-12-01");
  });
});

describe("fecha corta", () => {
  it("muestra día/mes/año sin ceros a la izquierda, en la hora local", () => {
    expect(fechaCorta(new Date(2026, 11, 1, 15, 30).toISOString())).toBe("1/12/2026");
  });
});

describe("fecha larga", () => {
  it("día de la semana con mayúscula, día y mes", () => {
    expect(fechaLarga(new Date(2026, 11, 6, 10, 0))).toBe("Domingo, 6 de diciembre");
  });
});
