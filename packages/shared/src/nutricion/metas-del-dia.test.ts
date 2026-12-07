import { describe, expect, it } from "vitest";
import {
  armarParametrosDeMeta,
  diferenciaDeMacrosNotable,
  kcalDeMacros,
  metaDelDia,
  type MetaGuardada,
} from "./metas-del-dia";

const meta = (vigenteDesde: string, tipoDia: MetaGuardada["tipoDia"], kcal: number): MetaGuardada => ({
  vigenteDesde,
  tipoDia,
  kcal,
  proteinasG: 100,
  carbohidratosG: 200,
  grasasG: 60,
  aguaMl: null,
});

// Historia del spec: "todos" el 1/12 y el par entreno/descanso el 5/12.
const historia: MetaGuardada[] = [
  meta("2026-12-05", "entreno", 2200),
  meta("2026-12-01", "todos", 2000),
  meta("2026-12-05", "descanso", 1800),
];

describe("Requirement: Meta vigente de un día", () => {
  it("Configuración más reciente: día sin entrenamientos usa la de descanso", () => {
    expect(metaDelDia(historia, "2026-12-06", false)).toEqual(meta("2026-12-05", "descanso", 1800));
  });

  it("Fecha anterior al último cambio: usa la meta para todos los días", () => {
    expect(metaDelDia(historia, "2026-12-03", true)).toEqual(meta("2026-12-01", "todos", 2000));
  });

  it("Día con entrenamiento: usa la de entreno", () => {
    expect(metaDelDia(historia, "2026-12-05", true)).toEqual(meta("2026-12-05", "entreno", 2200));
  });

  it("Sin metas hasta esa fecha: no hay meta vigente", () => {
    expect(metaDelDia(historia, "2026-11-30", true)).toBeNull();
    expect(metaDelDia([], "2026-12-06", false)).toBeNull();
  });

  it("Una sola meta para todos los días no depende del entrenamiento", () => {
    const solo = [meta("2026-12-01", "todos", 2000)];
    expect(metaDelDia(solo, "2026-12-06", true)).toEqual(solo[0]);
    expect(metaDelDia(solo, "2026-12-06", false)).toEqual(solo[0]);
  });
});

describe("Requirement: Kcal que suman los macros", () => {
  it("Suma de macros: 150 P, 150 C y 50 G dan 1650 kcal", () => {
    expect(kcalDeMacros({ proteinasG: 150, carbohidratosG: 150, grasasG: 50 })).toBe(1650);
  });

  it("redondea al entero", () => {
    expect(kcalDeMacros({ proteinasG: 100.4, carbohidratosG: 0, grasasG: 0.1 })).toBe(403);
  });
});

describe("Aviso de macros que no suman (más del 5 %)", () => {
  it("Diferencia grande: 1650 contra 2000 kcal", () => {
    expect(diferenciaDeMacrosNotable(2000, { proteinasG: 150, carbohidratosG: 150, grasasG: 50 })).toBe(true);
  });

  it("Diferencia chica: 1960 contra 2000 kcal", () => {
    expect(diferenciaDeMacrosNotable(2000, { proteinasG: 150, carbohidratosG: 250, grasasG: 40 })).toBe(false);
  });

  it("justo en el 5 % no avisa; apenas pasado, sí", () => {
    // 1900 kcal de macros contra 2000: 5 % exacto.
    expect(diferenciaDeMacrosNotable(2000, { proteinasG: 475, carbohidratosG: 0, grasasG: 0 })).toBe(false);
    expect(diferenciaDeMacrosNotable(2000, { proteinasG: 474, carbohidratosG: 0, grasasG: 0 })).toBe(true);
  });
});

describe("Parámetros guardados con la meta (design D2)", () => {
  it("guarda las entradas del cálculo con la edad a la fecha y la versión", () => {
    expect(
      armarParametrosDeMeta(
        {
          sexo: "femenino",
          fechaNacimiento: "2001-03-15",
          pesoKg: 60,
          alturaCm: 165,
          nivelActividad: "ligero",
          objetivo: "mantener",
        },
        "2026-12-06",
      ),
    ).toEqual({ version: 1, sexo: "femenino", edad: 25, pesoKg: 60, alturaCm: 165, nivelActividad: "ligero" });
  });

  it("redondea el peso a un decimal (libras convertidas)", () => {
    const p = armarParametrosDeMeta(
      {
        sexo: "masculino",
        fechaNacimiento: "1990-01-01",
        pesoKg: 79.83226,
        alturaCm: 180,
        nivelActividad: "moderado",
        objetivo: "ganar_musculo",
      },
      "2026-12-06",
    );
    expect(p.pesoKg).toBe(79.8);
  });
});
