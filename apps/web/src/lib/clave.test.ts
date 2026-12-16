import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { urlCrearContrasena } from "./invitaciones/nucleo";
import { textosDeClave } from "./clave";

const leer = (ruta: string) => readFileSync(new URL(`../../../../supabase/${ruta}`, import.meta.url), "utf8");

describe("crear contraseña en el alta (C-36b)", () => {
  it("el link del mail de alta lleva alta=1", () => {
    expect(urlCrearContrasena("https://sitio.ejemplo.test", "jefa+a@ejemplo.test")).toBe(
      "https://sitio.ejemplo.test/recuperar-clave?email=jefa%2Ba%40ejemplo.test&alta=1",
    );
  });

  it("desde el mail de alta dice «Creá»", () => {
    expect(textosDeClave("1")).toMatchObject({ titulo: "Creá tu contraseña", campo: "Contraseña", boton: "Crear contraseña" });
  });

  it("sin el parámetro sigue diciendo «Recuperá»", () => {
    for (const alta of [null, "", "0"]) {
      expect(textosDeClave(alta)).toMatchObject({ titulo: "Recuperá tu contraseña", campo: "Contraseña nueva", boton: "Cambiar contraseña" });
    }
  });

  it("el mail del código sirve para crear y para cambiar", () => {
    expect(leer("templates/recuperacion.html")).toContain("crear o cambiar tu contraseña");
    expect(leer("config.toml")).toContain('subject = "Tu código para la contraseña"');
  });
});
