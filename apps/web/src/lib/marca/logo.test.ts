import { describe, expect, it } from "vitest";
import { ErrorDeAccion } from "@/lib/invitaciones/nucleo";
import { colorDeAcento, logoValido, MAX_BYTES_LOGO } from "./logo";

const archivo = (tipo: string, bytes: number) => new Blob([new Uint8Array(bytes)], { type: tipo });
const codigoDe = (f: () => unknown) => {
  try {
    f();
    return null;
  } catch (e) {
    return e instanceof ErrorDeAccion ? e.message : "OTRO";
  }
};

describe("Requirement: Marca editable por el Jefe (validaciones del servidor)", () => {
  it("Subir un logo: PNG, JPEG y WebP de hasta 1 MB", () => {
    expect(logoValido(archivo("image/png", 200 * 1024))).toBe(true);
    expect(logoValido(archivo("image/jpeg", MAX_BYTES_LOGO))).toBe(true);
    expect(logoValido(archivo("image/webp", 10))).toBe(true);
  });

  it("Logo SVG o demasiado grande", () => {
    expect(logoValido(archivo("image/svg+xml", 10))).toBe(false);
    expect(logoValido(archivo("image/png", 2 * 1024 * 1024))).toBe(false);
  });

  it("sin archivo no hay nada que validar", () => {
    expect(logoValido(null)).toBe(true);
    expect(logoValido(archivo("", 0))).toBe(true);
  });

  it("Cambiar el color: se guarda en minúscula y sin espacios", () => {
    expect(colorDeAcento(" #2F80ED ")).toBe("#2f80ed");
  });

  it("vacío es sin color (vuelve el acento de la plataforma)", () => {
    expect(colorDeAcento("  ")).toBe("");
  });

  it("Color inválido", () => {
    expect(codigoDe(() => colorDeAcento("naranja"))).toBe("COLOR_INVALIDO");
    expect(codigoDe(() => colorDeAcento("#ff7a3"))).toBe("COLOR_INVALIDO");
  });

  it("Acento oscuro: se acepta porque el texto blanco se lee encima", () => {
    expect(codigoDe(() => colorDeAcento("#1d3a8a"))).toBeNull();
  });
});
