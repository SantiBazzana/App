import { describe, expect, it } from "vitest";
import { camposConError } from "./errores";
import { ejercicioPersonalizadoSchema } from "./ejercicio";
import { serieSchema } from "./serie";
import { advertenciaKcalMacros, alimentoPersonalizadoSchema } from "./alimento";
import { calcularRecetaPorPorcion, recetaSchema } from "./receta";
import { crearCuestionarioNutricionalSchema } from "./cuestionario";
import { equipamientoSchema, TIPOS_EJERCICIO } from "../dominio/enums";

describe("Requirement: Valores permitidos del dominio", () => {
  it("Valor fuera de la lista", () => {
    const r = ejercicioPersonalizadoSchema.safeParse({
      nombre: "Swing",
      equipamiento: "kettlebell_gigante",
      musculoPrimario: "gluteos",
      tipo: "peso_reps",
    });
    expect(camposConError(r)).toEqual(["equipamiento"]);
    expect(equipamientoSchema.safeParse("pesa_rusa").success).toBe(true);
  });

  it("Lista completa de tipos de ejercicio", () => {
    expect(TIPOS_EJERCICIO).toHaveLength(8);
  });
});

describe("Requirement: Ejercicio personalizado", () => {
  const valido = {
    nombre: "  Remo con Mancuerna a 1 Brazo ",
    equipamiento: "mancuerna",
    musculoPrimario: "dorsales",
    tipo: "peso_reps",
    musculosSecundarios: ["biceps"],
  };

  it("Ejercicio válido (y recorta espacios)", () => {
    const r = ejercicioPersonalizadoSchema.safeParse(valido);
    expect(r.success).toBe(true);
    expect(r.success && r.data.nombre).toBe("Remo con Mancuerna a 1 Brazo");
  });

  it("Falta un obligatorio", () => {
    const sinPrimario = { ...valido, musculoPrimario: undefined };
    expect(camposConError(ejercicioPersonalizadoSchema.safeParse(sinPrimario))).toEqual(["musculoPrimario"]);
  });

  it("Secundario igual al primario", () => {
    const r = ejercicioPersonalizadoSchema.safeParse({ ...valido, musculosSecundarios: ["dorsales", "biceps"] });
    expect(camposConError(r)).toEqual(["musculosSecundarios"]);
  });

  it("Secundarios repetidos", () => {
    const r = ejercicioPersonalizadoSchema.safeParse({ ...valido, musculosSecundarios: ["biceps", "biceps"] });
    expect(camposConError(r)).toEqual(["musculosSecundarios"]);
  });

  it("Nombre de más de 80 caracteres", () => {
    const r = ejercicioPersonalizadoSchema.safeParse({ ...valido, nombre: "x".repeat(81) });
    expect(camposConError(r)).toEqual(["nombre"]);
  });

  it("Instrucciones y errores comunes opcionales, recortados", () => {
    const r = ejercicioPersonalizadoSchema.safeParse({
      ...valido,
      instrucciones: "  Apoyá la rodilla en el banco.  ",
      erroresComunes: " Girar el torso. ",
    });
    expect(r.success && r.data.instrucciones).toBe("Apoyá la rodilla en el banco.");
    expect(r.success && r.data.erroresComunes).toBe("Girar el torso.");
    const sinTextos = ejercicioPersonalizadoSchema.safeParse(valido);
    expect(sinTextos.success && sinTextos.data.instrucciones).toBeUndefined();
  });

  it("Instrucciones o errores comunes vacíos quedan sin valor", () => {
    const r = ejercicioPersonalizadoSchema.safeParse({ ...valido, instrucciones: "   ", erroresComunes: "" });
    expect(r.success && r.data.instrucciones).toBeUndefined();
    expect(r.success && r.data.erroresComunes).toBeUndefined();
  });

  it("Instrucciones o errores comunes de más de 2000 caracteres", () => {
    const r = ejercicioPersonalizadoSchema.safeParse({
      ...valido,
      instrucciones: "x".repeat(2001),
      erroresComunes: "y".repeat(2001),
    });
    expect(camposConError(r)).toEqual(["instrucciones", "erroresComunes"]);
    expect(ejercicioPersonalizadoSchema.safeParse({ ...valido, instrucciones: "x".repeat(2000) }).success).toBe(true);
  });
});

describe("Requirement: Valores de una serie según el tipo de ejercicio", () => {
  const base = { tipoSerie: "normal", completada: true } as const;

  it("Peso y repeticiones válida", () => {
    expect(serieSchema.safeParse({ ...base, tipoEjercicio: "peso_reps", pesoKg: 60, reps: 10 }).success).toBe(true);
  });

  it("Falta un campo del tipo", () => {
    const r = serieSchema.safeParse({ ...base, tipoEjercicio: "peso_distancia", pesoKg: 50 });
    expect(camposConError(r)).toEqual(["distanciaM"]);
  });

  it("Campo que el tipo no usa", () => {
    const r = serieSchema.safeParse({ ...base, tipoEjercicio: "duracion", duracionS: 60, pesoKg: 10 });
    expect(camposConError(r)).toEqual(["pesoKg"]);
  });

  it("RPE y RIR juntos", () => {
    const r = serieSchema.safeParse({ ...base, tipoEjercicio: "peso_reps", pesoKg: 60, reps: 10, rpe: 8, rir: 2 });
    expect(camposConError(r)).toEqual(["rir"]);
  });

  it("RPE en pasos de 0,5 y negativos rechazados", () => {
    expect(serieSchema.safeParse({ ...base, tipoEjercicio: "peso_reps", pesoKg: 60, reps: 10, rpe: 8.5 }).success).toBe(true);
    expect(camposConError(serieSchema.safeParse({ ...base, tipoEjercicio: "peso_reps", pesoKg: 60, reps: 10, rpe: 8.3 }))).toEqual(["rpe"]);
    expect(camposConError(serieSchema.safeParse({ ...base, tipoEjercicio: "peso_reps", pesoKg: -5, reps: 10 }))).toEqual(["pesoKg"]);
  });
});

describe("Requirement: Alimento personalizado", () => {
  const barrita = {
    nombre: "Barrita casera",
    porcionGramos: 40,
    kcal: 180,
    proteinasG: 6,
    carbohidratosG: 22,
    grasasG: 7,
  };

  it("Alimento válido", () => {
    expect(alimentoPersonalizadoSchema.safeParse(barrita).success).toBe(true);
  });

  it("Macro negativo", () => {
    expect(camposConError(alimentoPersonalizadoSchema.safeParse({ ...barrita, grasasG: -2 }))).toEqual(["grasasG"]);
  });
});

describe("Requirement: Advertencia de calorías contra macros", () => {
  const macros = { proteinasG: 20, carbohidratosG: 30, grasasG: 10 };

  it("Dentro del margen", () => {
    expect(advertenciaKcalMacros({ ...macros, kcal: 300 }).advertir).toBe(false);
  });

  it("Fuera del margen", () => {
    expect(advertenciaKcalMacros({ ...macros, kcal: 350 })).toEqual({
      advertir: true,
      kcalEsperadas: 290,
      diferenciaPorcentaje: 20.7,
    });
  });

  it("Macros en cero", () => {
    expect(advertenciaKcalMacros({ proteinasG: 0, carbohidratosG: 0, grasasG: 0, kcal: 50 }).advertir).toBe(true);
    expect(advertenciaKcalMacros({ proteinasG: 0, carbohidratosG: 0, grasasG: 0, kcal: 0 }).advertir).toBe(false);
  });
});

describe("Requirement: Recetas", () => {
  const arroz = { kcalPor100g: 130, proteinasPor100g: 2.7, carbohidratosPor100g: 28, grasasPor100g: 0.3 };
  const pollo = { kcalPor100g: 165, proteinasPor100g: 31, carbohidratosPor100g: 0, grasasPor100g: 3.6 };

  it("Receta de dos porciones", () => {
    const porPorcion = calcularRecetaPorPorcion(
      [
        { ...arroz, gramos: 200 },
        { ...pollo, gramos: 100 },
      ],
      2,
    );
    expect(porPorcion.kcal).toBe(212.5);
  });

  it("Porciones inválidas", () => {
    const r = recetaSchema.safeParse({ nombre: "Arroz con pollo", porciones: 0, ingredientes: [{ ...arroz, gramos: 200 }] });
    expect(camposConError(r)).toEqual(["porciones"]);
  });
});

describe("Requirement: Datos del cuestionario nutricional", () => {
  const schema = crearCuestionarioNutricionalSchema("2026-11-30");
  const valido = {
    fechaNacimiento: "1996-01-15",
    pesoKg: 80,
    alturaCm: 180,
    sexo: "masculino",
    nivelActividad: "moderado",
    objetivo: "mantener",
  };

  it("Cuestionario válido", () => {
    expect(schema.safeParse(valido).success).toBe(true);
  });

  it("Peso fuera de rango", () => {
    expect(camposConError(schema.safeParse({ ...valido, pesoKg: 12 }))).toEqual(["pesoKg"]);
  });

  it("Fecha futura", () => {
    expect(camposConError(schema.safeParse({ ...valido, fechaNacimiento: "2027-01-01" }))).toEqual(["fechaNacimiento"]);
  });
});
