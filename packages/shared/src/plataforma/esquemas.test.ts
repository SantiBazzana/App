import { describe, expect, it } from "vitest";
import {
  alimentoGlobalSchema,
  ANALISIS_IA_POR_SOCIO_DIA,
  cadenaNuevaSchema,
  confirmaBaja,
  ejercicioGlobalSchema,
  emailDeConsentimientoSchema,
  invitacionPlataformaSchema,
  jefeInicialSchema,
  marcaSchema,
  resumenLote,
  sedeNuevaSchema,
  sugerirSlug,
} from "./esquemas";

describe("sugerirSlug", () => {
  it("arma un slug sin tildes, en minúsculas y con guiones", () => {
    expect(sugerirSlug("Cadena Ñandú  Oeste!")).toBe("cadena-nandu-oeste");
    expect(sugerirSlug("  --Gym 24/7-- ")).toBe("gym-24-7");
  });
});

describe("esquemas de la plataforma", () => {
  it("cadena nueva: slug con el formato de la base y la IA apagada por defecto", () => {
    expect(cadenaNuevaSchema.parse({ nombre: "Cadena Oeste", slug: "cadena-oeste" }).ia).toBe(false);
    expect(cadenaNuevaSchema.parse({ nombre: "Cadena Oeste", slug: "cadena-oeste", ia: true }).ia).toBe(true);
    expect(cadenaNuevaSchema.safeParse({ nombre: "Cadena Oeste", slug: "Cadena Oeste" }).success).toBe(false);
    expect(cadenaNuevaSchema.safeParse({ nombre: " ", slug: "x" }).success).toBe(false);
  });

  it("la baja se confirma escribiendo el identificador exacto", () => {
    expect(confirmaBaja("cadena-norte", " cadena-norte ")).toBe(true);
    expect(confirmaBaja("cadena-norte", "cadena-nor")).toBe(false);
    expect(confirmaBaja("", "")).toBe(false);
  });

  it("el tope de análisis con IA es de 3 por socio y por día", () => {
    expect(ANALISIS_IA_POR_SOCIO_DIA).toBe(3);
  });

  it("ejercicio global: lo mismo que acepta la base", () => {
    const base = { nombre: "Remo con barra T", equipamiento: "barra", musculoPrimario: "dorsales", tipo: "peso_reps" };
    expect(ejercicioGlobalSchema.safeParse(base).success).toBe(true);
    expect(ejercicioGlobalSchema.parse({ ...base, instrucciones: "  ", erroresComunes: "" })).toMatchObject({
      instrucciones: null,
      erroresComunes: null,
      musculosSecundarios: [],
    });
    expect(ejercicioGlobalSchema.safeParse({ ...base, nombre: "x".repeat(81) }).success).toBe(false);
    expect(ejercicioGlobalSchema.safeParse({ ...base, equipamiento: "nave" }).success).toBe(false);
    expect(ejercicioGlobalSchema.safeParse({ ...base, musculosSecundarios: ["dorsales"] }).success).toBe(false);
    expect(ejercicioGlobalSchema.safeParse({ ...base, musculosSecundarios: ["biceps", "biceps"] }).success).toBe(false);
  });

  it("alimento global: rangos por 100 g y porciones sin repetir", () => {
    const base = { nombre: "Milanesa", categoria: "carnes", kcal: 262, proteinas: 19, carbohidratos: 14, grasas: 15 };
    expect(alimentoGlobalSchema.safeParse(base).success).toBe(true);
    expect(alimentoGlobalSchema.safeParse({ ...base, kcal: 901 }).success).toBe(false);
    expect(alimentoGlobalSchema.safeParse({ ...base, grasas: 150 }).success).toBe(false);
    expect(alimentoGlobalSchema.safeParse({ ...base, categoria: "inexistente" }).success).toBe(false);
    const dos = [
      { nombre: "1 Milanesa", gramos: 120 },
      { nombre: "1 milanesa", gramos: 130 },
    ];
    expect(alimentoGlobalSchema.safeParse({ ...base, porciones: dos }).success).toBe(false);
    expect(alimentoGlobalSchema.safeParse({ ...base, porciones: [{ nombre: "Plato", gramos: 0 }] }).success).toBe(false);
  });

  it("alimento global: código de barras opcional, normalizado a EAN-13 o EAN-8", () => {
    const base = { nombre: "Crema", categoria: "lacteos", kcal: 340, proteinas: 2, carbohidratos: 3, grasas: 36 };
    expect(alimentoGlobalSchema.parse(base).codigoBarras).toBeNull();
    expect(alimentoGlobalSchema.parse({ ...base, codigoBarras: "  " }).codigoBarras).toBeNull();
    expect(alimentoGlobalSchema.parse({ ...base, codigoBarras: "7790742014122" }).codigoBarras).toBe("7790742014122");
    // UPC-A de 12 dígitos: se guarda como EAN-13.
    expect(alimentoGlobalSchema.parse({ ...base, codigoBarras: "036000291452" }).codigoBarras).toBe("0036000291452");
    expect(alimentoGlobalSchema.safeParse({ ...base, codigoBarras: "7790742014123" }).success).toBe(false);
    expect(alimentoGlobalSchema.safeParse({ ...base, codigoBarras: "abc" }).success).toBe(false);
  });

  it("búsqueda de consentimientos: email válido, sin distinguir mayúsculas", () => {
    expect(emailDeConsentimientoSchema.parse("  SOCIA.Demo@Ejemplo.test ")).toBe("socia.demo@ejemplo.test");
    expect(emailDeConsentimientoSchema.safeParse("no-es-un-email").success).toBe(false);
  });

  it("marca: color hex de 6 dígitos y nombre de la app de hasta 30", () => {
    expect(marcaSchema.safeParse({ nombre: "Cadena Norte", nombreApp: "Norte Fit", colorAcento: "#FF7A3D" }).data?.colorAcento).toBe(
      "#ff7a3d",
    );
    expect(marcaSchema.safeParse({ nombre: "Cadena Norte", nombreApp: "", colorAcento: "naranja" }).success).toBe(false);
    expect(marcaSchema.safeParse({ nombre: "Cadena Norte", nombreApp: "x".repeat(31), colorAcento: "#ff7a3d" }).success).toBe(false);
  });

  it("sede y Jefe", () => {
    expect(sedeNuevaSchema.safeParse({ nombre: "Palermo", direccion: "" }).data).toEqual({ nombre: "Palermo", direccion: null });
    expect(jefeInicialSchema.safeParse({ nombre: "Jefa", apellido: "Oeste", email: " Jefa.Oeste@Ejemplo.test " }).data?.email).toBe(
      "jefa.oeste@ejemplo.test",
    );
    expect(jefeInicialSchema.safeParse({ nombre: "Jefa", apellido: "Oeste", email: "no-es-email" }).success).toBe(false);
  });

  it("invitación: rol invitable, usos y días de vigencia", () => {
    const sede = "c0000000-0000-4000-8000-000000000001";
    expect(invitacionPlataformaSchema.safeParse({ rol: "socio", sedeId: sede, usos: "100", dias: "30" }).data).toEqual({
      rol: "socio",
      sedeId: sede,
      usos: 100,
      dias: 30,
    });
    expect(invitacionPlataformaSchema.safeParse({ rol: "profesional", sedeId: sede, usos: 1, dias: 30 }).success).toBe(false);
    expect(invitacionPlataformaSchema.safeParse({ rol: "socio", sedeId: sede, usos: 0, dias: 30 }).success).toBe(false);
  });
});

describe("resumenLote (spec alta-masiva-de-socios: avance del lote)", () => {
  it("cuenta por estado y calcula el porcentaje de sumadas", () => {
    const estados = ["sumada", "pendiente", "pendiente", "sin_enviar", "error_envio", "vencida", "revocada"] as const;
    expect(resumenLote(estados.map((estado) => ({ estado })))).toEqual({
      total: 7,
      sumada: 1,
      pendiente: 2,
      sin_enviar: 1,
      error_envio: 1,
      vencida: 1,
      revocada: 1,
      porcentajeSumadas: 14,
    });
  });

  it("lote vacío: 0 %", () => {
    expect(resumenLote([]).porcentajeSumadas).toBe(0);
  });
});
