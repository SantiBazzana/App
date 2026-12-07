// El cliente real arranca un temporizador de refresco de sesión que loguea después de los tests.
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

import { armarConfiguracion, configuracionVigente, huboEntrenoEl, mensajeDeMetas, metasDesdeServidor, type MetaDeLaApp } from "./metas";

const FILA = {
  vigente_desde: "2026-12-01",
  tipo_dia: "todos" as const,
  kcal: 2000,
  proteinas_g: 120,
  carbohidratos_g: 250,
  grasas_g: 56,
  agua_ml: null,
  objetivo: "mantener" as const,
  origen: "calculada" as const,
  parametros: { version: 1, sexo: "femenino", edad: 25, pesoKg: 60, alturaCm: 165, nivelActividad: "ligero" },
};

const meta = (vigenteDesde: string, tipoDia: MetaDeLaApp["tipoDia"], kcal = 2000): MetaDeLaApp => ({
  vigenteDesde,
  tipoDia,
  kcal,
  proteinasG: 120,
  carbohidratosG: 250,
  grasasG: 56,
  aguaMl: null,
  objetivo: "mantener",
  origen: "calculada",
  parametros: null,
});

describe("metasDesdeServidor", () => {
  it("pasa las filas a la forma de la app, con los parámetros del cálculo", () => {
    const [m] = metasDesdeServidor([FILA]);
    expect(m).toEqual({
      vigenteDesde: "2026-12-01",
      tipoDia: "todos",
      kcal: 2000,
      proteinasG: 120,
      carbohidratosG: 250,
      grasasG: 56,
      aguaMl: null,
      objetivo: "mantener",
      origen: "calculada",
      parametros: { version: 1, sexo: "femenino", edad: 25, pesoKg: 60, alturaCm: 165, nivelActividad: "ligero" },
    });
  });

  it("ignora parámetros con otra forma (una meta de un profesional, por ejemplo)", () => {
    const [m] = metasDesdeServidor([{ ...FILA, parametros: { otra: "cosa" } }]);
    expect(m?.parametros).toBeNull();
  });
});

describe("Requirement: Metas de hoy en Nutrición — día de entreno", () => {
  const iso = (h: number, dia = 6) => new Date(2026, 11, dia, h, 0).toISOString();

  it("cuenta un entrenamiento que empezó hoy en la zona del teléfono", () => {
    expect(huboEntrenoEl([{ inicio: iso(8) }], "2026-12-06")).toBe(true);
  });

  it("no cuenta los de otro día", () => {
    expect(huboEntrenoEl([{ inicio: iso(23, 5) }, { inicio: iso(1, 7) }], "2026-12-06")).toBe(false);
  });

  it("sin entrenamientos, es día de descanso", () => {
    expect(huboEntrenoEl([], "2026-12-06")).toBe(false);
  });
});

describe("configuracionVigente", () => {
  it("devuelve las filas del último día vigente hasta la fecha", () => {
    const metas = [meta("2026-11-01", "todos", 1800), meta("2026-12-01", "entreno", 2200), meta("2026-12-01", "descanso", 1900), meta("2026-12-10", "todos")];
    expect(configuracionVigente(metas, "2026-12-06").map((m) => m.tipoDia)).toEqual(["entreno", "descanso"]);
  });

  it("sin metas vigentes devuelve una lista vacía", () => {
    expect(configuracionVigente([meta("2026-12-10", "todos")], "2026-12-06")).toEqual([]);
  });
});

describe("armarConfiguracion", () => {
  const valores = { kcal: 2000, proteinasG: 120, carbohidratosG: 250, grasasG: 56, aguaMl: 2000 };
  const parametros = { version: 1 as const, sexo: "femenino" as const, edad: 25, pesoKg: 60, alturaCm: 165, nivelActividad: "ligero" as const };

  it("una sola meta para todos los días", () => {
    const c = armarConfiguracion({ objetivo: "mantener", editada: false, parametros, distintas: false, todos: valores, entreno: valores, descanso: valores });
    expect(c).toEqual({ objetivo: "mantener", origen: "calculada", parametros, metas: [{ tipoDia: "todos", ...valores }] });
  });

  it("el par de días de entreno y de descanso, sin la de todos los días", () => {
    const c = armarConfiguracion({
      objetivo: "ganar_musculo",
      editada: true,
      parametros,
      distintas: true,
      todos: valores,
      entreno: { ...valores, kcal: 2400 },
      descanso: { ...valores, kcal: 2100 },
    });
    expect(c.origen).toBe("manual");
    expect(c.metas.map((m) => [m.tipoDia, m.kcal])).toEqual([
      ["entreno", 2400],
      ["descanso", 2100],
    ]);
  });
});

describe("mensajeDeMetas", () => {
  it("traduce los códigos de la base", () => {
    expect(mensajeDeMetas("OBJETIVO_NO_PERMITIDO_MENOR")).toMatch(/profesional/);
    expect(mensajeDeMetas("FALTA_FECHA_NACIMIENTO")).toMatch(/fecha de nacimiento/);
    expect(mensajeDeMetas("SIN_ACCESO_NUTRICION")).toMatch(/registro nutricional/);
  });

  it("un código desconocido da el mensaje genérico", () => {
    expect(mensajeDeMetas("otra cosa")).toBe(mensajeDeMetas("GENERICO"));
  });
});
