import { describe, expect, it } from "vitest";
import { camposConError } from "./errores";
import { crearRegistroSchema, contrasenaSchema, emailSchema, LARGO_MINIMO_CONTRASENA } from "./registro";

const HOY = "2026-12-01";
const valido = {
  nombre: "Dolores",
  apellido: "Socia",
  fechaNacimiento: "1996-01-15",
  sexo: "femenino",
  email: "dolores@ejemplo.test",
  contrasena: "Entrena2026",
} as const;

describe("Requirement: Registro con email y contraseña (contraseña)", () => {
  it("acepta 8 o más caracteres con letra y número", () => {
    expect(contrasenaSchema.safeParse("abcdefg1").success).toBe(true);
    expect(LARGO_MINIMO_CONTRASENA).toBe(8);
  });

  it("Contraseña débil: sin número", () => {
    expect(contrasenaSchema.safeParse("abcdefgh").success).toBe(false);
  });

  it("Contraseña débil: sin letra", () => {
    expect(contrasenaSchema.safeParse("12345678").success).toBe(false);
  });

  it("Contraseña débil: corta", () => {
    expect(contrasenaSchema.safeParse("abc123").success).toBe(false);
  });
});

describe("Requirement: Registro con email y contraseña (datos)", () => {
  const esquema = crearRegistroSchema(HOY);

  it("Registro válido", () => {
    expect(esquema.safeParse(valido).success).toBe(true);
  });

  it("normaliza el email (espacios y mayúsculas)", () => {
    const r = esquema.safeParse({ ...valido, email: "  Dolores@Ejemplo.TEST " });
    expect(r.success && r.data.email).toBe("dolores@ejemplo.test");
  });

  it("Fecha de nacimiento inválida: futura", () => {
    expect(camposConError(esquema.safeParse({ ...valido, fechaNacimiento: "2026-12-02" }))).toEqual(["fechaNacimiento"]);
  });

  it("Fecha de nacimiento inválida: anterior a 1900", () => {
    expect(camposConError(esquema.safeParse({ ...valido, fechaNacimiento: "1899-12-31" }))).toEqual(["fechaNacimiento"]);
  });

  it("rechaza un sexo inexistente, nombre vacío y email mal formado", () => {
    const r = esquema.safeParse({ ...valido, sexo: "x", nombre: "  ", email: "no-es-email" });
    expect(camposConError(r).sort()).toEqual(["email", "nombre", "sexo"]);
  });

  it("emailSchema sirve para ingreso y recuperación", () => {
    expect(emailSchema.safeParse("socio.centro@ejemplo.test").success).toBe(true);
    expect(emailSchema.safeParse("socio.centro").success).toBe(false);
  });
});
