import { describe, expect, it } from "vitest";
import { TIPOS_CONSENTIMIENTO } from "../dominio/enums";
import {
  CONSENTIMIENTOS_OPCIONALES,
  DOCUMENTOS_LEGALES,
  TEXTO_AUTORIZACION_TUTOR,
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
      "medidas_corporales",
      "compartir_entrenador",
      "compartir_profesional",
      "compartir_nutricionista",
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
    expect(versionVigente("privacidad")).toBe("2026-12-provisorio-10");
    expect(DOCUMENTOS_LEGALES.privacidad.actualizado).toBe("2026-12-16");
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

describe("Requirement: medidas y fotos con consentimiento propio (C-34)", () => {
  const c = textoDeConsentimiento("medidas_corporales");
  const privacidad = textoPlano(DOCUMENTOS_LEGALES.privacidad.secciones);
  const tutor = TEXTO_AUTORIZACION_TUTOR.parrafos("Mateo").join(" ").toLowerCase();

  it("el consentimiento dice que lo ve solo el socio y que las fotos nunca se comparten", () => {
    const texto = [c.resumen, ...c.detalle].join(" ").toLowerCase();
    expect(texto).toContain("solo vos");
    expect(texto).toMatch(/ni tu entrenador ni el gimnasio/);
    expect(texto).toMatch(/ni las medidas ni las fotos/);
  });

  it("la política de privacidad describe medidas y fotos de progreso, y que no entran en enlaces ni informes", () => {
    expect(privacidad).toContain("medidas corporales");
    expect(privacidad).toContain("fotos de progreso");
    expect(privacidad).toMatch(/solo para mayores de 18/);
    expect(privacidad).toMatch(/nunca[^.]*enlace[^.]*informe/);
    expect(DOCUMENTOS_LEGALES.privacidad.actualizado).toBe("2026-12-16");
  });

  it("la autorización del tutor cubre las medidas corporales y tiene una versión nueva", () => {
    expect(tutor).toContain("medidas corporales");
    expect(TEXTO_AUTORIZACION_TUTOR.version).toBe("2026-12-provisorio-2");
  });
});

describe("Requirement: la privacidad describe al profesional invitado (C-33)", () => {
  const texto = textoPlano(DOCUMENTOS_LEGALES.privacidad.secciones);
  const medidas = textoDeConsentimiento("medidas_corporales");
  const profesional = textoDeConsentimiento("compartir_profesional");

  it("explica que un profesional invitado entra con un código al email, sin contraseña, y qué puede ver", () => {
    expect(texto).toContain("profesional invitado");
    expect(texto).toMatch(/código[^.]*email/);
    expect(texto).toMatch(/si las incluís, medidas corporales y fotos de progreso/);
  });

  it("dice que puede editar las metas solo si el socio lo permite y que el socio puede cortar el acceso", () => {
    expect(texto).toMatch(/editar[^.]*metas[^.]*solo si/);
    expect(texto).toMatch(/cortar[^.]*cuando quieras/);
  });

  it("cuenta que el entrenador y el gimnasio siguen sin ver medidas ni fotos", () => {
    expect([medidas.resumen, ...medidas.detalle].join(" ").toLowerCase()).toMatch(/ni tu entrenador ni el gimnasio/);
  });

  it("los consentimientos cambiados tienen versión nueva y el de profesionales menciona la invitación", () => {
    expect(medidas.version).toBe("2026-12-provisorio-2");
    expect(profesional.version).toBe("2026-12-provisorio-2");
    expect([profesional.resumen, ...profesional.detalle].join(" ").toLowerCase()).toContain("invitar");
  });
});
