import { describe, expect, it } from "vitest";
import { textos } from "@/i18n/es-AR";
import { codigoDe, estadoDeCodigo, mensajeDeError } from "./errores";

describe("Errores de la plataforma (design D2 y D13)", () => {
  it.each([
    ["SIN_PERMISO", 403],
    ["SIN_SESION", 403],
    ["CADENA_INEXISTENTE", 404],
    ["INVITACION_INEXISTENTE", 404],
    ["SLUG_EN_USO", 409],
    ["MEMBRESIA_EXISTENTE", 409],
    ["ULTIMO_JEFE_ADMIN", 409],
    ["CADENA_SUSPENDIDA", 409],
    ["NOMBRE_EN_USO", 409],
    ["TIPO_EN_USO", 409],
    ["ALIMENTO_INEXISTENTE", 404],
    ["CONFIRMACION_INVALIDA", 400],
    ["COLOR_INVALIDO", 400],
    ["DATOS_INVALIDOS", 400],
    ["MAILS_SIN_CONFIGURAR", 500],
    ["MAIL_RECHAZADO", 500],
    ["DESCONOCIDO", 500],
  ] as const)("%s responde %i", (codigo, estado) => {
    expect(estadoDeCodigo(codigo)).toBe(estado);
  });

  it("traduce cada código conocido a un mensaje en voseo", () => {
    expect(mensajeDeError("SLUG_EN_USO")).toBe(textos.plataforma.errores.SLUG_EN_USO);
    expect(mensajeDeError("SIN_PERMISO")).toBe("No tenés permiso para hacer esto.");
  });

  it("un código desconocido cae en el mensaje genérico, sin mostrar el error crudo", () => {
    expect(mensajeDeError("relation does not exist")).toBe(textos.plataforma.errores.DESCONOCIDO);
  });

  it("un mail rechazado muestra el motivo del proveedor", () => {
    expect(mensajeDeError("MAIL_RECHAZADO", "The domain gmail.com is not verified")).toBe(
      "No pudimos mandar el mail. El proveedor respondió: «The domain gmail.com is not verified».",
    );
    expect(mensajeDeError("MAIL_RECHAZADO")).toBe("No pudimos mandar el mail. El proveedor respondió: «sin detalle».");
  });

  it("lee el código de un error de PostgREST o de un Error", () => {
    expect(codigoDe({ message: "SLUG_EN_USO", code: "P0001" })).toBe("SLUG_EN_USO");
    expect(codigoDe(new Error("SIN_PERMISO"))).toBe("SIN_PERMISO");
    expect(codigoDe({ message: "permission denied for table x", code: "42501" })).toBe("SIN_PERMISO");
    expect(codigoDe("algo raro")).toBe("DESCONOCIDO");
  });
});
