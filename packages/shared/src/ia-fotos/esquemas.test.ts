import { describe, expect, it } from "vitest";
import {
  CLAVES_OCULTOS,
  ESQUEMA_JSON_RESPUESTA_MODELO,
  PROMPT_SISTEMA_ANALISIS,
  leerRespuestaModelo,
  preguntasOcultos,
  promptCorreccion,
  resultadoAnalisisIaSchema,
} from "./analisis";

const VALIDA = {
  hay_comida: true,
  alimentos: [
    { nombre: "milanesa de carne", gramos: 180, kcal: 390, proteinas: 28, carbohidratos: 20, grasas: 21, confianza: 0.8 },
  ],
  ocultos_probables: ["aceite_manteca"],
};

describe("respuesta del modelo (RN-IA-03)", () => {
  it("acepta un JSON válido", () => {
    const leida = leerRespuestaModelo(JSON.stringify(VALIDA));
    expect(leida.ok).toBe(true);
    if (leida.ok) expect(leida.respuesta.alimentos[0]?.nombre).toBe("milanesa de carne");
  });

  it("acepta el JSON dentro de un bloque de código", () => {
    expect(leerRespuestaModelo("```json\n" + JSON.stringify(VALIDA) + "\n```").ok).toBe(true);
  });

  it("rechaza texto que no es JSON, con el motivo", () => {
    const leida = leerRespuestaModelo("Veo una milanesa con puré.");
    expect(leida.ok).toBe(false);
    if (!leida.ok) expect(leida.error).toMatch(/JSON/);
  });

  it("rechaza un alimento sin gramos", () => {
    const sinGramos = { ...VALIDA, alimentos: [{ ...VALIDA.alimentos[0], gramos: undefined }] };
    const leida = leerRespuestaModelo(JSON.stringify(sinGramos));
    expect(leida.ok).toBe(false);
    if (!leida.ok) expect(leida.error).toMatch(/gramos/);
  });

  it("rechaza confianza fuera de 0 a 1 y gramos no positivos", () => {
    const fuera = { ...VALIDA, alimentos: [{ ...VALIDA.alimentos[0], confianza: 1.4 }] };
    const cero = { ...VALIDA, alimentos: [{ ...VALIDA.alimentos[0], gramos: 0 }] };
    expect(leerRespuestaModelo(JSON.stringify(fuera)).ok).toBe(false);
    expect(leerRespuestaModelo(JSON.stringify(cero)).ok).toBe(false);
  });

  it("ignora claves de ocultos desconocidas en lugar de fallar", () => {
    const leida = leerRespuestaModelo(JSON.stringify({ ...VALIDA, ocultos_probables: ["aceite_manteca", "sal"] }));
    expect(leida.ok).toBe(true);
    if (leida.ok) expect(leida.respuesta.ocultos_probables).toEqual(["aceite_manteca"]);
  });

  it("acepta una foto sin comida", () => {
    const leida = leerRespuestaModelo(JSON.stringify({ hay_comida: false, alimentos: [], ocultos_probables: [] }));
    expect(leida.ok).toBe(true);
  });
});

describe("esquema JSON que se le pide al proveedor", () => {
  it("pide exactamente los campos que valida Zod", () => {
    const item = ESQUEMA_JSON_RESPUESTA_MODELO.properties.alimentos.items;
    expect(Object.keys(ESQUEMA_JSON_RESPUESTA_MODELO.properties).sort()).toEqual(
      ["alimentos", "hay_comida", "ocultos_probables"].sort(),
    );
    expect([...item.required].sort()).toEqual(
      ["carbohidratos", "confianza", "gramos", "grasas", "kcal", "nombre", "proteinas"].sort(),
    );
    expect(ESQUEMA_JSON_RESPUESTA_MODELO.properties.ocultos_probables.items.enum).toEqual([...CLAVES_OCULTOS]);
  });
});

describe("prompts", () => {
  it("el de sistema pide nombres genéricos en español e ignorar personas", () => {
    expect(PROMPT_SISTEMA_ANALISIS).toMatch(/español/);
    expect(PROMPT_SISTEMA_ANALISIS).toMatch(/personas/);
  });

  it("el de corrección incluye el error de validación", () => {
    expect(promptCorreccion("alimentos.0.gramos: requerido")).toContain("alimentos.0.gramos: requerido");
  });
});

describe("preguntas por lo que no se ve (RN-IA-06)", () => {
  it("siempre trae las tres, sin destacar si el modelo no marca nada", () => {
    expect(preguntasOcultos([])).toEqual([
      { clave: "aceite_manteca", destacada: false },
      { clave: "salsas_aderezos", destacada: false },
      { clave: "azucar_bebidas", destacada: false },
    ]);
  });

  it("destaca las que marca el modelo sin sacar ninguna", () => {
    const preguntas = preguntasOcultos(["azucar_bebidas"]);
    expect(preguntas).toHaveLength(3);
    expect(preguntas.filter((p) => p.destacada).map((p) => p.clave)).toEqual(["azucar_bebidas"]);
  });
});

describe("resultado guardado (D5)", () => {
  it("valida la forma que lee la app", () => {
    const resultado = {
      version: 1,
      sin_alimentos: false,
      alimentos: [
        {
          nombre: "Milanesa de carne",
          nombre_detectado: "milanesa de carne",
          gramos: 180,
          confianza: 0.8,
          fuente: "base",
          alimento_id: "c2800000-0000-4000-8000-000000000001",
          kcal: 414,
          proteinas: 31.1,
          carbohidratos: 18,
          grasas: 23.1,
          modelo: { kcal: 390, proteinas: 28, carbohidratos: 20, grasas: 21 },
        },
      ],
      preguntas: preguntasOcultos(["aceite_manteca"]),
    };
    expect(resultadoAnalisisIaSchema.safeParse(resultado).success).toBe(true);
    expect(resultadoAnalisisIaSchema.safeParse({ ...resultado, version: 2 }).success).toBe(false);
  });
});
