import { describe, expect, it } from "vitest";
import { rachaSemanal, semanaLocal } from "./racha";

const BA = "America/Argentina/Buenos_Aires";
// Lunes 30 de noviembre de 2026, 12:00 en Buenos Aires (15:00 UTC).
const AHORA = new Date("2026-11-30T15:00:00Z");
// Un día de cada semana, en hora local de Buenos Aires (UTC−3).
const enSemana = (semanasAtras: number) =>
  new Date(Date.parse("2026-12-02T15:00:00Z") - semanasAtras * 7 * 86_400_000);

describe("Requirement: Racha semanal", () => {
  it("Racha con la semana actual entrenada", () => {
    const fechas = [enSemana(0), enSemana(1), enSemana(2)];
    expect(rachaSemanal(fechas, new Date("2026-12-03T15:00:00Z"), BA)).toBe(3);
  });

  it("Semana actual todavía sin entrenar", () => {
    const fechas = [enSemana(1), enSemana(2), enSemana(3), enSemana(4)];
    expect(rachaSemanal(fechas, AHORA, BA)).toBe(4);
  });

  it("Semana salteada", () => {
    const fechas = [enSemana(0), enSemana(2), enSemana(3), enSemana(4)];
    expect(rachaSemanal(fechas, new Date("2026-12-03T15:00:00Z"), BA)).toBe(1);
  });

  it("Sin entrenamientos la racha es 0", () => {
    expect(rachaSemanal([], AHORA, BA)).toBe(0);
  });

  it("Borde de domingo a la noche", () => {
    // Domingo 29/11 23:30 en Buenos Aires = lunes 30/11 02:30 UTC.
    const domingoNoche = new Date("2026-11-30T02:30:00Z");
    const lunesMediodia = new Date("2026-11-30T15:00:00Z");
    expect(semanaLocal(domingoNoche, BA)).toBe(semanaLocal(new Date("2026-11-27T15:00:00Z"), BA));
    expect(semanaLocal(domingoNoche, BA)).not.toBe(semanaLocal(lunesMediodia, BA));
  });
});
