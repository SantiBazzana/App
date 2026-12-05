import { cuandoFue, diaYMes, duracionLegible, textoDeSerie, valorSemanal } from "./progreso-formato";

const BA = "America/Argentina/Buenos_Aires";

describe("formato del progreso", () => {
  it("duración legible", () => {
    expect(duracionLegible(6300)).toBe("1 h 45 min");
    expect(duracionLegible(2700)).toBe("45 min");
    expect(duracionLegible(0)).toBe("0 min");
  });

  it("valor semanal según la métrica, con la unidad del socio", () => {
    expect(valorSemanal("duracion", 6300, "kg")).toBe("1 h 45 min");
    expect(valorSemanal("volumen", 9850, "kg")).toBe("9.850 kg");
    expect(valorSemanal("volumen", 1000, "lb")).toBe("2.204,6 lb");
    expect(valorSemanal("reps", 1234, "kg")).toBe("1.234");
  });

  it("día y mes en hora local", () => {
    expect(diaYMes("2026-12-04T01:30:00Z", BA)).toBe("3/12");
  });

  it("cuándo fue: hoy, ayer o la fecha", () => {
    const ahora = new Date("2026-12-04T15:00:00Z");
    expect(cuandoFue("2026-12-04T11:00:00Z", ahora, BA)).toBe("hoy");
    expect(cuandoFue("2026-12-03T11:00:00Z", ahora, BA)).toBe("ayer");
    expect(cuandoFue("2026-11-26T11:00:00Z", ahora, BA)).toBe("26/11");
  });

  it("texto de una serie según el tipo de ejercicio", () => {
    expect(textoDeSerie("peso_reps", { pesoKg: 90, reps: 10 }, "kg")).toBe("90 kg × 10");
    expect(textoDeSerie("peso_reps", { pesoKg: 100, reps: 5 }, "lb")).toBe("220,5 lb × 5");
    expect(textoDeSerie("reps_peso_corporal", { reps: 12 }, "kg")).toBe("12 reps");
    expect(textoDeSerie("duracion", { duracionS: 105 }, "kg")).toBe("1:45");
    expect(textoDeSerie("distancia_duracion", { distanciaM: 5000, duracionS: 1800 }, "kg")).toBe("5 km · 30:00");
  });
});
