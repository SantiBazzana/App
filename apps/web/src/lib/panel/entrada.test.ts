import { describe, expect, it } from "vitest";
import { destinoDeEntrada, type CadenaDelStaff } from "./entrada";

const norte: CadenaDelStaff = { id: "n", slug: "norte", nombre: "Norte", roles: ["entrenador"], colorAcento: null };
const sur: CadenaDelStaff = { id: "s", slug: "sur", nombre: "Sur", roles: ["admin_sede"], colorAcento: null };

describe("Requirement: Entrada al panel", () => {
  it("Una sola cadena: va a su panel", () => {
    expect(destinoDeEntrada({ cadenas: [norte], recordada: null, esSuperadmin: false })).toEqual({ tipo: "cadena", slug: "norte" });
  });

  it("Una sola cadena: ignora una cookie de otra", () => {
    expect(destinoDeEntrada({ cadenas: [norte], recordada: "sur", esSuperadmin: false })).toEqual({ tipo: "cadena", slug: "norte" });
  });

  it("Varias cadenas sin cadena recordada: selector", () => {
    expect(destinoDeEntrada({ cadenas: [norte, sur], recordada: null, esSuperadmin: false })).toEqual({ tipo: "selector", cadenas: [norte, sur] });
  });

  it("Varias cadenas con cadena recordada: va a esa", () => {
    expect(destinoDeEntrada({ cadenas: [norte, sur], recordada: "sur", esSuperadmin: false })).toEqual({ tipo: "cadena", slug: "sur" });
  });

  it("Cadena recordada que ya no corresponde: selector", () => {
    expect(destinoDeEntrada({ cadenas: [norte, sur], recordada: "oeste", esSuperadmin: false })).toEqual({ tipo: "selector", cadenas: [norte, sur] });
  });

  it("Sin staff: sin acceso", () => {
    expect(destinoDeEntrada({ cadenas: [], recordada: "norte", esSuperadmin: false })).toEqual({ tipo: "sin-acceso" });
  });

  it("Superadministrador sin staff: plataforma", () => {
    expect(destinoDeEntrada({ cadenas: [], recordada: null, esSuperadmin: true })).toEqual({ tipo: "plataforma" });
  });

  it("Superadministrador que además es staff: su cadena", () => {
    expect(destinoDeEntrada({ cadenas: [norte], recordada: null, esSuperadmin: true })).toEqual({ tipo: "cadena", slug: "norte" });
  });
});
