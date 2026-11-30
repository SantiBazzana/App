import { describe, expect, it } from "vitest";
import { calcularEdad } from "./edad";
import { metabolismoBasal } from "./metabolismo";
import { calcularMetas, type PerfilNutricional } from "./metas";
import { PARAMETROS_NUTRICIONALES_POR_DEFECTO } from "./parametros";

const REFERENCIA = "2026-11-30";

// Hombre de 80 kg, 180 cm y 30 años al 2026-11-30.
const hombre: PerfilNutricional = {
  sexo: "masculino",
  fechaNacimiento: "1996-01-15",
  pesoKg: 80,
  alturaCm: 180,
  nivelActividad: "moderado",
  objetivo: "mantener",
};

describe("Requirement: Parámetros nutricionales configurables (valores por defecto)", () => {
  it("coinciden con el spec (SU-10, SU-11)", () => {
    expect(PARAMETROS_NUTRICIONALES_POR_DEFECTO).toEqual({
      factorActividad: { sedentario: 1.2, ligero: 1.375, moderado: 1.55, intenso: 1.725, muy_intenso: 1.9 },
      ajustePorObjetivo: { bajar_grasa: 0.8, mantener: 1, ganar_musculo: 1.1 },
      proteinaGPorKg: { bajar_grasa: 2.0, mantener: 1.8, ganar_musculo: 1.8 },
      porcentajeGrasas: 0.25,
    });
  });

  it("Cambio de parámetros", () => {
    const params = {
      ...PARAMETROS_NUTRICIONALES_POR_DEFECTO,
      ajustePorObjetivo: { ...PARAMETROS_NUTRICIONALES_POR_DEFECTO.ajustePorObjetivo, bajar_grasa: 0.85 },
    };
    const r = calcularMetas({ ...hombre, objetivo: "bajar_grasa" }, REFERENCIA, params);
    expect(r.ok && r.valor.kcal).toBe(2345);
  });
});

describe("Requirement: Edad a partir de la fecha de nacimiento", () => {
  it("Cumpleaños todavía no cumplido", () => {
    expect(calcularEdad("2008-12-01", "2026-11-30")).toBe(17);
  });

  it("Cumpleaños el mismo día", () => {
    expect(calcularEdad("2008-11-30", "2026-11-30")).toBe(18);
  });
});

describe("Requirement: Metabolismo basal con Mifflin-St Jeor", () => {
  const base = { pesoKg: 80, alturaCm: 180, edad: 30 };

  it("Masculino", () => {
    expect(metabolismoBasal({ ...base, sexo: "masculino" })).toBe(1780);
  });

  it("Femenino", () => {
    expect(metabolismoBasal({ ...base, sexo: "femenino" })).toBe(1614);
  });

  it("Otro o no informado (PA-08: promedio, −78)", () => {
    expect(metabolismoBasal({ ...base, sexo: "otro" })).toBe(1697);
  });
});

describe("Requirement: Meta calórica diaria", () => {
  it("Mantener con actividad moderada", () => {
    const r = calcularMetas(hombre, REFERENCIA);
    expect(r.ok && r.valor.kcal).toBe(2759);
  });

  it("Bajar grasa", () => {
    const r = calcularMetas({ ...hombre, objetivo: "bajar_grasa" }, REFERENCIA);
    expect(r.ok && r.valor.kcal).toBe(2207);
  });

  it("Ganar músculo", () => {
    const r = calcularMetas({ ...hombre, objetivo: "ganar_musculo" }, REFERENCIA);
    expect(r.ok && r.valor.kcal).toBe(3035);
  });
});

describe("Requirement: Reparto inicial de macros", () => {
  it("Reparto estándar", () => {
    const mujer: PerfilNutricional = {
      sexo: "femenino",
      fechaNacimiento: "2001-06-10",
      pesoKg: 60,
      alturaCm: 165,
      nivelActividad: "ligero",
      objetivo: "mantener",
    };
    const r = calcularMetas(mujer, REFERENCIA);
    expect(r).toEqual({
      ok: true,
      valor: { kcal: 1850, proteinasG: 108, grasasG: 51, carbohidratosG: 240 },
    });
  });

  it("Proteína al bajar grasa", () => {
    const r = calcularMetas({ ...hombre, objetivo: "bajar_grasa" }, REFERENCIA);
    expect(r.ok && r.valor.proteinasG).toBe(160);
  });

  it("Carbohidratos nunca negativos", () => {
    const extremo: PerfilNutricional = {
      sexo: "femenino",
      fechaNacimiento: "1936-01-01",
      pesoKg: 300,
      alturaCm: 100,
      nivelActividad: "sedentario",
      objetivo: "bajar_grasa",
    };
    const r = calcularMetas(extremo, REFERENCIA);
    expect(r.ok && r.valor.carbohidratosG).toBe(0);
  });
});

describe("Requirement: Protección para menores de edad", () => {
  const menor17: PerfilNutricional = { ...hombre, fechaNacimiento: "2009-03-01", objetivo: "bajar_grasa" };

  it("Menor sin habilitación", () => {
    expect(calcularMetas(menor17, REFERENCIA)).toEqual({
      ok: false,
      codigo: "DEFICIT_NO_HABILITADO_MENOR",
    });
  });

  it("Menor habilitado por un profesional", () => {
    const r = calcularMetas({ ...menor17, deficitHabilitadoPorProfesional: true }, REFERENCIA);
    expect(r.ok).toBe(true);
  });

  it("Menor con objetivo mantener", () => {
    const menor16: PerfilNutricional = { ...hombre, fechaNacimiento: "2010-05-01", objetivo: "mantener" };
    expect(calcularMetas(menor16, REFERENCIA).ok).toBe(true);
  });
});
