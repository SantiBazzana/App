// C-52: esquemas, texto y mails de la autorización del tutor (spec autorizacion-del-tutor).
import { describe, expect, it } from "vitest";
import { DOCUMENTOS_LEGALES, TEXTO_AUTORIZACION_TUTOR } from "../legal/textos";
import { mailPedidoTutor, mailTutorAutorizado, type MarcaDeMail } from "../mails/plantillas";
import { formatearCodigoTutor, pedidoTutorSchema, respuestaTutorSchema } from "./esquemas";

const marca: MarcaDeMail = { nombreCadena: "Cadena Norte", nombreApp: "Norte Fit", colorAcento: "#ff7a3d", logoUrl: null };
const gimnasioId = "b0000000-0000-4000-8000-000000000001";

describe("pedido por email", () => {
  it("recorta y pasa a minúsculas el email", () => {
    expect(pedidoTutorSchema.parse({ gimnasioId, email: "  Laura@Ejemplo.test " }).email).toBe("laura@ejemplo.test");
  });

  it("rechaza un email o una cadena inválidos", () => {
    expect(pedidoTutorSchema.safeParse({ gimnasioId, email: "laura" }).success).toBe(false);
    expect(pedidoTutorSchema.safeParse({ gimnasioId: "x", email: "laura@ejemplo.test" }).success).toBe(false);
  });
});

describe("respuesta del tutor", () => {
  const datos = { nombre: " Laura García ", vinculo: "madre", declara: true };

  it("acepta nombre, vínculo y declaración", () => {
    expect(respuestaTutorSchema.parse(datos)).toEqual({ nombre: "Laura García", vinculo: "madre", declara: true });
  });

  it.each([
    ["sin declaración", { ...datos, declara: false }],
    ["sin nombre", { ...datos, nombre: "  " }],
    ["con otro vínculo", { ...datos, vinculo: "amiga" }],
  ])("rechaza %s", (_caso, entrada) => {
    expect(respuestaTutorSchema.safeParse(entrada).success).toBe(false);
  });
});

it("el código de recepción se muestra en dos grupos de cuatro", () => {
  expect(formatearCodigoTutor("K7QM2XPD")).toBe("K7QM-2XPD");
});

describe("texto que acepta el tutor", () => {
  const texto = TEXTO_AUTORIZACION_TUTOR.parrafos("Sofía").join(" ");

  it("dice qué habilita, incluido el análisis de fotos con IA, y qué no", () => {
    expect(texto).toContain("Sofía");
    expect(texto).toContain("inteligencia artificial");
    expect(texto).toContain("No vas a ver sus datos");
    expect(texto).toContain("bajar grasa");
  });

  it("tiene versión, para el historial", () => {
    expect(TEXTO_AUTORIZACION_TUTOR.version).toMatch(/^\S{1,40}$/);
  });
});

describe("política de privacidad", () => {
  const texto = DOCUMENTOS_LEGALES.privacidad.secciones.flatMap((s) => s.parrafos).join(" ");

  it("dice qué se guarda del tutor y qué ve el gimnasio en la recepción", () => {
    expect(texto).toContain("guardamos su nombre, su vínculo con vos y, si fue por email, su dirección");
    expect(texto).toContain("en la recepción ve tu nombre y tu fecha de nacimiento");
  });
});

describe("mails del tutor", () => {
  it("el pedido lleva la marca, solo el nombre y el enlace, sin datos de salud en el asunto", () => {
    const m = mailPedidoTutor({ marca, nombre: "Sofía", url: "https://sitio.ejemplo.test/autorizar/abc" });
    expect(m.asunto).toBe("Sofía te pide una autorización en Norte Fit");
    expect(m.html).toContain('href="https://sitio.ejemplo.test/autorizar/abc"');
    expect(m.html).toContain("Cadena Norte");
    expect(m.texto).toContain("72 horas");
    expect(m.texto).not.toContain("<");
  });

  it("la confirmación trae el enlace para revocar", () => {
    const m = mailTutorAutorizado({ marca, nombre: "Sofía", urlRevocar: "https://sitio.ejemplo.test/autorizar/revocar/xyz" });
    expect(m.html).toContain('href="https://sitio.ejemplo.test/autorizar/revocar/xyz"');
    expect(m.texto).toContain("https://sitio.ejemplo.test/autorizar/revocar/xyz");
  });

  it("escapa el nombre", () => {
    expect(mailPedidoTutor({ marca, nombre: "<b>Sofía</b>", url: "https://x.test" }).html).not.toContain("<b>Sofía</b>");
  });
});
