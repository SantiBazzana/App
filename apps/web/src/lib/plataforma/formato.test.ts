import { describe, expect, it } from "vitest";
import { conVariables, fechaCorta, fechaHora, minutosParaReenviar } from "./formato";

describe("Formato de los textos de la plataforma", () => {
  it("reemplaza las variables entre llaves, todas las veces que aparezcan", () => {
    expect(conVariables("{n} de {max} usos ({n})", { n: 12, max: 100 })).toBe("12 de 100 usos (12)");
  });

  it("deja la llave si falta la variable (se nota en la pantalla, no rompe)", () => {
    expect(conVariables("Hola, {nombre}", {})).toBe("Hola, {nombre}");
  });

  it("fechas en la hora de Argentina", () => {
    expect(fechaCorta("2027-01-04T02:00:00Z")).toBe("3 ene 2027");
    expect(fechaHora("2026-12-05T13:42:00Z")).toBe("5 dic 2026, 10:42");
  });

  it("minutos que faltan para poder reenviar (10 minutos entre mails)", () => {
    const ahora = new Date("2026-12-05T13:00:00Z");
    expect(minutosParaReenviar("2026-12-05T12:57:00Z", ahora)).toBe(7);
    expect(minutosParaReenviar("2026-12-05T12:50:00Z", ahora)).toBe(0);
    expect(minutosParaReenviar(null, ahora)).toBe(0);
  });
});
