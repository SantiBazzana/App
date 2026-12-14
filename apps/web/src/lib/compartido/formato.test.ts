import { describe, expect, it } from "vitest";
import { diaConSemana, diaCorto, textoDeSerie } from "./formato";

const serie = { tipoSerie: "normal" as const, completada: true, pesoKg: null, reps: null, duracionS: null, distanciaM: null };

describe("formato del enlace compartido", () => {
  it("muestra la fecha del registro sin correrla por zona horaria", () => {
    expect(diaCorto("2026-12-01")).toBe("1/12");
    expect(diaConSemana("2026-12-14")).toBe("lun 14/12");
  });
  it.each([
    [{ pesoKg: 80, reps: 8 }, "80 kg × 8"],
    [{ reps: 12 }, "12 reps"],
    [{ duracionS: 45 }, "45 s"],
    [{}, "—"],
  ])("escribe la serie %j", (datos, texto) => expect(textoDeSerie({ ...serie, ...datos })).toBe(texto));
});
