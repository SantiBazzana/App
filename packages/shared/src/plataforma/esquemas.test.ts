import { describe, expect, it } from "vitest";
import {
  cadenaNuevaSchema,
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
  it("cadena nueva: slug con el formato de la base", () => {
    const plan = "d0000000-0000-4000-8000-000000000001";
    expect(cadenaNuevaSchema.safeParse({ nombre: "Cadena Oeste", slug: "cadena-oeste", planId: plan }).success).toBe(true);
    expect(cadenaNuevaSchema.safeParse({ nombre: "Cadena Oeste", slug: "Cadena Oeste", planId: plan }).success).toBe(false);
    expect(cadenaNuevaSchema.safeParse({ nombre: " ", slug: "x", planId: plan }).success).toBe(false);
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
