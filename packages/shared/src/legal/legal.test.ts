import { describe, expect, it } from "vitest";
import { TIPOS_CONSENTIMIENTO } from "../dominio/enums";
import {
  CONSENTIMIENTOS_OPCIONALES,
  DOCUMENTOS_LEGALES,
  textoDeConsentimiento,
  versionVigente,
} from "./textos";

const textoPlano = (secciones: readonly { titulo: string; parrafos: readonly string[] }[]) =>
  secciones.flatMap((s) => [s.titulo, ...s.parrafos]).join(" ").toLowerCase();

describe("Requirement: Textos legales versionados (D4)", () => {
  it("términos y privacidad tienen versión, título, secciones y están marcados como provisorios", () => {
    for (const tipo of ["terminos", "privacidad"] as const) {
      const doc = DOCUMENTOS_LEGALES[tipo];
      expect(doc.version).toMatch(/^\S{1,40}$/);
      expect(doc.provisorio).toBe(true);
      expect(doc.titulo.length).toBeGreaterThan(0);
      expect(doc.secciones.length).toBeGreaterThan(0);
      for (const s of doc.secciones) expect(s.parrafos.length).toBeGreaterThan(0);
    }
  });

  it("hay un texto para cada consentimiento opcional, en el orden de la pantalla", () => {
    expect(CONSENTIMIENTOS_OPCIONALES.map((c) => c.tipo)).toEqual([
      "registro_nutricional",
      "fotos_ia",
      "compartir_entrenador",
      "compartir_profesional",
    ]);
    for (const c of CONSENTIMIENTOS_OPCIONALES) {
      expect(c.version).toMatch(/^\S{1,40}$/);
      expect(c.resumen.length).toBeGreaterThan(0);
    }
  });

  it("versionVigente cubre todos los tipos que se otorgan desde la app", () => {
    const otorgables = TIPOS_CONSENTIMIENTO.filter((t) => t !== "autorizacion_tutor");
    for (const t of otorgables) expect(versionVigente(t)).toMatch(/^\S{1,40}$/);
    expect(versionVigente("terminos")).toBe(DOCUMENTOS_LEGALES.terminos.version);
  });

  it("el aviso de que la app no reemplaza a un profesional de la salud está en los términos (RN-PV-06)", () => {
    expect(textoPlano(DOCUMENTOS_LEGALES.terminos.secciones)).toContain("no reemplaza");
  });
});

describe("Requirement: Compartir con el entrenador cubre solo entrenamientos (PA-03)", () => {
  const c = textoDeConsentimiento("compartir_entrenador");
  const texto = [c.resumen, ...c.detalle].join(" ").toLowerCase();

  it("dice que comparte los entrenamientos", () => {
    expect(texto).toContain("entrenamientos");
  });

  it("aclara que no comparte medidas, fotos ni comidas", () => {
    expect(texto).toMatch(/no ve[^.]*medidas/);
    expect(texto).toMatch(/no ve[^.]*fotos/);
    expect(texto).toMatch(/no ve[^.]*comidas/);
  });
});

describe("Requirement: la privacidad dice qué ve la administración del gimnasio (C-42)", () => {
  const texto = textoPlano(DOCUMENTOS_LEGALES.privacidad.secciones);

  it("tiene una versión nueva, para que la app vuelva a pedir la aceptación", () => {
    expect(versionVigente("privacidad")).toBe("2026-12-provisorio-5");
    expect(DOCUMENTOS_LEGALES.privacidad.actualizado).toBe("2026-12-15");
  });

  it("nombra los datos de cada socio que ve la administración y para qué", () => {
    expect(texto).toContain(
      "la administración del gimnasio ve tu nombre, tu email, tus sedes, tus fechas de alta y baja y la fecha de tu último entrenamiento. la usa para acercarse si dejás de venir.",
    );
  });

  it("aclara lo que no ve, y ya no dice que no recibe datos de cada persona", () => {
    expect(texto).toContain("el gimnasio no ve qué entrenás, qué comés, tus medidas ni tus fotos.");
    expect(texto).not.toContain("sin datos de cada persona");
  });
});

describe("Requirement: la privacidad describe el informe PDF (C-32)", () => {
  const texto = textoPlano(DOCUMENTOS_LEGALES.privacidad.secciones);
  it("dice qué incluye, que no se guarda copia y que no se puede retirar", () => {
    expect(texto).toContain("informe pdf");
    expect(texto).toMatch(/no guardamos una copia/i);
    expect(texto).toMatch(/no se puede retirar/i);
  });
});
