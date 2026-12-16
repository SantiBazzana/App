import { describe, expect, it } from "vitest";
import { diaYMes, entero, haceCuanto } from "./nutricion-formato";

describe("formatos de Nutrición (C-55)", () => {
  it("fechas, miles y antigüedad del último registro", () => {
    expect(diaYMes("2026-12-02T10:00:00+00:00")).toBe("02/12");
    expect(entero(1890.4)).toBe("1.890");
    expect(haceCuanto(null, "2026-12-16")).toBe("Sin registros");
    expect(haceCuanto("2026-12-16", "2026-12-16")).toBe("Hoy");
    expect(haceCuanto("2026-12-15", "2026-12-16")).toBe("Ayer");
    expect(haceCuanto("2026-12-10", "2026-12-16")).toBe("Hace 6 días");
  });
});
