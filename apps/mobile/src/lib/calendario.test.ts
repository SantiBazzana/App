import { celdasDelMes, mesDe, mesesEntre, tituloDelMes } from "./calendario";

describe("Requirement: Calendario de días entrenados (grilla)", () => {
  it("noviembre de 2026 empieza el domingo: la primera fila arranca el lunes 26/10", () => {
    const celdas = celdasDelMes({ anio: 2026, mes: 11 });
    expect(celdas).toHaveLength(42);
    expect(celdas[0]).toEqual({ fecha: "2026-10-26", dia: 26, delMes: false });
    expect(celdas[6]).toEqual({ fecha: "2026-11-01", dia: 1, delMes: true });
    expect(celdas[35]).toEqual({ fecha: "2026-11-30", dia: 30, delMes: true });
    expect(celdas[41]).toEqual({ fecha: "2026-12-06", dia: 6, delMes: false });
  });

  it("un mes que empieza el lunes no tiene días del mes anterior", () => {
    expect(celdasDelMes({ anio: 2027, mes: 2 })[0]).toEqual({ fecha: "2027-02-01", dia: 1, delMes: true });
  });

  it("mes de una fecha y navegación entre meses", () => {
    expect(mesDe("2026-12-04")).toEqual({ anio: 2026, mes: 12 });
    expect(mesesEntre({ anio: 2026, mes: 10 }, { anio: 2027, mes: 1 })).toBe(3);
  });

  it("título del mes en castellano", () => {
    expect(tituloDelMes({ anio: 2026, mes: 11 })).toBe("Noviembre 2026");
  });
});
