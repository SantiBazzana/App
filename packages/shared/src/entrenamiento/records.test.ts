import { describe, expect, it } from "vitest";
import { TIPOS_RECORD } from "../dominio/enums";
import type { SerieParaMetricas } from "./tipos";
import { recordsDeSerie } from "./records";

const serie = (s: Partial<SerieParaMetricas>): SerieParaMetricas => ({
  tipoSerie: "normal",
  completada: true,
  ...s,
});

describe("Requirement: Récords personales (C-14, D7)", () => {
  it("tipos de récord: los de la KB más mayor_duracion", () => {
    expect(TIPOS_RECORD).toEqual([
      "mayor_peso",
      "mejor_1rm",
      "mayor_volumen_serie",
      "mas_reps",
      "mayor_distancia",
      "menor_tiempo",
      "mayor_duracion",
    ]);
  });

  it("peso y repeticiones: peso, 1RM, volumen y repeticiones", () => {
    expect(recordsDeSerie("peso_reps", serie({ pesoKg: 80, reps: 5 }), null)).toEqual({
      mayor_peso: 80,
      mejor_1rm: 93.3,
      mayor_volumen_serie: 400,
      mas_reps: 5,
    });
  });

  it("más de 12 repeticiones: sin 1RM estimado", () => {
    const r = recordsDeSerie("peso_reps", serie({ pesoKg: 50, reps: 15 }), null);
    expect(r.mejor_1rm).toBeUndefined();
    expect(r.mas_reps).toBe(15);
  });

  it("calentamiento y series sin completar no dan récords", () => {
    expect(recordsDeSerie("peso_reps", serie({ tipoSerie: "calentamiento", pesoKg: 100, reps: 5 }), null)).toEqual({});
    expect(recordsDeSerie("peso_reps", serie({ completada: false, pesoKg: 100, reps: 5 }), null)).toEqual({});
  });

  it("con lastre usa los kilos efectivos; sin peso corporal solo cuenta repeticiones", () => {
    expect(recordsDeSerie("peso_corporal_lastre", serie({ pesoKg: 10, reps: 10 }), 78)).toEqual({
      mayor_peso: 88,
      mejor_1rm: 117.3,
      mayor_volumen_serie: 880,
      mas_reps: 10,
    });
    expect(recordsDeSerie("peso_corporal_lastre", serie({ pesoKg: 10, reps: 10 }), null)).toEqual({ mas_reps: 10 });
  });

  it("peso corporal: repeticiones y volumen si hay peso", () => {
    expect(recordsDeSerie("reps_peso_corporal", serie({ reps: 12 }), 70)).toEqual({
      mas_reps: 12,
      mayor_volumen_serie: 840,
    });
    expect(recordsDeSerie("reps_peso_corporal", serie({ reps: 12 }), null)).toEqual({ mas_reps: 12 });
  });

  it("duración, distancia y peso con duración o distancia", () => {
    expect(recordsDeSerie("duracion", serie({ duracionS: 75 }), null)).toEqual({ mayor_duracion: 75 });
    expect(recordsDeSerie("duracion_peso", serie({ pesoKg: 20, duracionS: 60 }), null)).toEqual({
      mayor_peso: 20,
      mayor_duracion: 60,
    });
    expect(recordsDeSerie("distancia_duracion", serie({ distanciaM: 5000, duracionS: 1500 }), null)).toEqual({
      mayor_distancia: 5000,
    });
    expect(recordsDeSerie("peso_distancia", serie({ pesoKg: 32, distanciaM: 40 }), null)).toEqual({
      mayor_peso: 32,
      mayor_distancia: 40,
    });
  });

  it("valores en cero no son récord", () => {
    expect(recordsDeSerie("peso_reps", serie({ pesoKg: 0, reps: 10 }), null)).toEqual({ mas_reps: 10 });
    expect(recordsDeSerie("duracion", serie({ duracionS: 0 }), null)).toEqual({});
  });
});
