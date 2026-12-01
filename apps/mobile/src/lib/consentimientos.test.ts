import { versionVigente } from "@app/shared";
import { estadoLegal, mensajeDeConsentimiento, nutricionBloqueada, type ConsentimientoVigente } from "./consentimientos";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const vigente = (tipo: ConsentimientoVigente["tipo"], version = versionVigente(tipo === "autorizacion_tutor" ? "terminos" : tipo)) => ({
  tipo,
  version,
  otorgadoEn: "2026-12-01T12:00:00Z",
});

describe("Requirement: Términos y privacidad obligatorios", () => {
  it("Primer ingreso: sin consentimientos, pendiente", () => {
    expect(estadoLegal([])).toBe("pendiente");
  });

  it("Solo términos: pendiente (falta privacidad)", () => {
    expect(estadoLegal([vigente("terminos")])).toBe("pendiente");
  });

  it("Términos y privacidad vigentes: al día", () => {
    expect(estadoLegal([vigente("terminos"), vigente("privacidad")])).toBe("al-dia");
  });

  it("Versión nueva: aceptó una anterior, pendiente", () => {
    expect(estadoLegal([vigente("terminos", "v0"), vigente("privacidad")])).toBe("pendiente");
  });
});

describe("Requirement: Nutrición bloqueada para menores sin autorización", () => {
  const hoy = "2026-12-01";
  it("Socio de 15 años sin autorización: bloqueada", () => {
    expect(nutricionBloqueada({ fechaNacimiento: "2011-06-10", tutorAutorizadoEn: null }, hoy)).toBe(true);
  });
  it("Con autorización del tutor: no bloqueada", () => {
    expect(nutricionBloqueada({ fechaNacimiento: "2011-06-10", tutorAutorizadoEn: "2026-11-30T10:00:00Z" }, hoy)).toBe(false);
  });
  it("Cumple 18 hoy: no bloqueada", () => {
    expect(nutricionBloqueada({ fechaNacimiento: "2008-12-01", tutorAutorizadoEn: null }, hoy)).toBe(false);
  });
  it("Le falta un día para los 18: bloqueada", () => {
    expect(nutricionBloqueada({ fechaNacimiento: "2008-12-02", tutorAutorizadoEn: null }, hoy)).toBe(true);
  });
  it("Sin fecha de nacimiento: se trata como adulto (D5; la base vuelve a validar)", () => {
    expect(nutricionBloqueada({ fechaNacimiento: null, tutorAutorizadoEn: null }, hoy)).toBe(false);
  });
});

describe("Mensajes de error", () => {
  it("traduce los códigos de la base y usa uno genérico para lo desconocido", () => {
    expect(mensajeDeConsentimiento("REQUIERE_AUTORIZACION_TUTOR")).toMatch(/tutor/);
    expect(mensajeDeConsentimiento("CADENA_SUSPENDIDA")).toMatch(/suspendid/);
    expect(mensajeDeConsentimiento("otra cosa")).toMatch(/No pudimos guardar/);
  });
});
