import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ANALISIS_IA_POR_SOCIO_DIA } from "../plataforma/esquemas";
import {
  CODIGOS_RESERVA_IA,
  URL_FIRMADA_FOTO_COMIDA_SEGUNDOS,
  cuotaIaSchema,
  rutaFotoComida,
} from "./esquemas";

const USUARIO = "a0000000-0000-4000-8000-000000000009";
const GIMNASIO = "b0000000-0000-4000-8000-000000000001";
const FOTO = "c2700000-0000-4000-8000-000000000001";

describe("ruta de la foto de comida (C-27)", () => {
  it("es <persona>/<cadena>/<foto>.jpg", () => {
    expect(rutaFotoComida(USUARIO, GIMNASIO, FOTO)).toBe(`${USUARIO}/${GIMNASIO}/${FOTO}.jpg`);
  });

  it("normaliza a minúsculas, como la base", () => {
    expect(rutaFotoComida(USUARIO.toUpperCase(), GIMNASIO, FOTO)).toBe(`${USUARIO}/${GIMNASIO}/${FOTO}.jpg`);
  });

  it.each([
    ["usuario", "no-es-uuid", GIMNASIO, FOTO],
    ["cadena", USUARIO, "../otra", FOTO],
    ["foto", USUARIO, GIMNASIO, `${FOTO}/../x`],
  ])("rechaza un %s que no es uuid", (_nombre, u, g, f) => {
    expect(() => rutaFotoComida(u, g, f)).toThrow();
  });
});

describe("URL firmada de la foto de comida (C-27)", () => {
  it("vive 10 minutos como máximo", () => {
    expect(URL_FIRMADA_FOTO_COMIDA_SEGUNDOS).toBe(600);
  });
});

describe("cuota de la IA (C-27)", () => {
  it("acepta lo que devuelve mi_cuota_ia", () => {
    const fila = { habilitada: true, tope: 3, usados: 1, restantes: 2 };
    expect(cuotaIaSchema.parse(fila)).toEqual(fila);
  });

  it("rechaza números negativos, decimales y campos de más", () => {
    expect(cuotaIaSchema.safeParse({ habilitada: true, tope: 3, usados: -1, restantes: 2 }).success).toBe(false);
    expect(cuotaIaSchema.safeParse({ habilitada: true, tope: 3, usados: 1.5, restantes: 2 }).success).toBe(false);
    expect(cuotaIaSchema.safeParse({ habilitada: true, tope: 3, usados: 1, restantes: 2, extra: 1 }).success).toBe(false);
  });

  it("lista los códigos con que la base rechaza una reserva", () => {
    expect([...CODIGOS_RESERVA_IA].sort()).toEqual(
      ["CADENA_INACTIVA", "CUOTA_AGOTADA", "FOTO_AJENA", "IA_DESHABILITADA", "SIN_CONSENTIMIENTO"],
    );
  });
});

describe("paridad del tope con la base (C-27)", () => {
  it("privado.analisis_ia_por_socio_dia() vale lo mismo que ANALISIS_IA_POR_SOCIO_DIA", () => {
    const sql = readFileSync(
      fileURLToPath(new URL("../../../../supabase/migrations/20270103120000_fotos_comida_ia.sql", import.meta.url)),
      "utf8",
    );
    const m = /function privado\.analisis_ia_por_socio_dia\(\)[^$]*\$\$\s*select\s+(\d+)\s*\$\$/.exec(sql);
    expect(m, "no se encontró el tope en la migración").not.toBeNull();
    expect(Number(m?.[1])).toBe(ANALISIS_IA_POR_SOCIO_DIA);
  });
});
