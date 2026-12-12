import { describe, expect, it } from "vitest";
import { cuando, diaMes, grupoDe, numero, progresoContraObjetivo, rangoDeFechas, resumenDeObjetivo, unidadDe } from "./desafios-formato";

const base = { tipo: "cantidad_entrenamientos" as const, objetivo: 16, ejercicioNombre: null };

describe("formatos de los desafíos del panel", () => {
  it("rango de fechas: mismo mes, meses distintos y años distintos", () => {
    expect(rangoDeFechas("2026-12-01", "2026-12-31")).toBe("1 al 31 de diciembre");
    expect(rangoDeFechas("2026-11-23", "2026-12-20")).toBe("23 de noviembre al 20 de diciembre");
    expect(rangoDeFechas("2026-12-20", "2027-01-10")).toBe("20 de diciembre de 2026 al 10 de enero de 2027");
    expect(rangoDeFechas("2026-12-01", "2026-12-31", true)).toBe("1 al 31 de diciembre de 2026");
    expect(diaMes("2027-01-03")).toBe("3 de enero");
  });

  it("objetivo según el tipo", () => {
    expect(resumenDeObjetivo(base)).toBe("16 días entrenados");
    expect(resumenDeObjetivo({ tipo: "volumen_ejercicio", objetivo: 20000, ejercicioNombre: "Press de banca" })).toBe(
      "20.000 kg en Press de banca",
    );
    expect(resumenDeObjetivo({ tipo: "racha", objetivo: 4, ejercicioNombre: null })).toBe("4 semanas seguidas");
    expect(resumenDeObjetivo({ ...base, objetivo: 1 })).toBe("1 día entrenado");
    expect(unidadDe("racha", 4)).toBe("4 semanas");
    expect(numero(1250.5)).toBe("1.250,5");
  });

  it("cuánto falta", () => {
    const d = { estado: "en_curso" as const, inicio: "2026-12-01", fin: "2026-12-31" };
    expect(cuando(d, "2026-12-12")).toBe("faltan 19 días");
    expect(cuando(d, "2026-12-30")).toBe("falta 1 día");
    expect(cuando(d, "2026-12-31")).toBe("termina hoy");
    expect(cuando({ ...d, estado: "proximo" }, "2026-11-20")).toBe("empieza el 1 de diciembre");
    expect(cuando({ ...d, estado: "cerrando" }, "2027-01-02")).toBe("cerrando: resultado final el 3 de enero");
    expect(cuando({ ...d, estado: "terminado" }, "2027-02-01")).toBeNull();
  });

  it("grupos: cerrando figura en curso", () => {
    expect(["proximo", "en_curso", "cerrando", "terminado"].map((e) => grupoDe(e as never))).toEqual([
      "proximos",
      "en_curso",
      "en_curso",
      "terminados",
    ]);
  });

  it("columna Objetivo del ranking", () => {
    expect(progresoContraObjetivo(12, 16, false)).toEqual({ cumplido: false, texto: "Faltan 4" });
    expect(progresoContraObjetivo(15, 16, false)).toEqual({ cumplido: false, texto: "Falta 1" });
    expect(progresoContraObjetivo(14, 16, true)).toEqual({ cumplido: false, texto: "Faltaron 2" });
    expect(progresoContraObjetivo(20, 16, true)).toEqual({ cumplido: true, texto: "Cumplido" });
  });
});
