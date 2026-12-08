import { describe, expect, it } from "vitest";
import {
  MINUTOS_REINGRESO,
  PALABRA_BORRAR,
  errorFuncionSchema,
  pedidoBorrarCuentaSchema,
  pedidoExportarDatosSchema,
  reingresoReciente,
  respuestaBorrarCuentaSchema,
  respuestaExportarDatosSchema,
} from "./esquemas";

const GIMNASIO = "b0000000-0000-4000-8000-000000000001";

describe("pedido de borrado (C-25)", () => {
  it("acepta el gimnasio y la palabra BORRAR", () => {
    expect(pedidoBorrarCuentaSchema.safeParse({ gimnasioId: GIMNASIO, confirmacion: "BORRAR" }).success).toBe(true);
    expect(PALABRA_BORRAR).toBe("BORRAR");
  });

  it.each(["borrar", " BORRAR", "BORRA", ""])("rechaza la confirmación %j", (confirmacion) => {
    expect(pedidoBorrarCuentaSchema.safeParse({ gimnasioId: GIMNASIO, confirmacion }).success).toBe(false);
  });

  it("rechaza un gimnasio que no es uuid y campos de más", () => {
    expect(pedidoBorrarCuentaSchema.safeParse({ gimnasioId: "norte", confirmacion: "BORRAR" }).success).toBe(false);
    expect(
      pedidoBorrarCuentaSchema.safeParse({ gimnasioId: GIMNASIO, confirmacion: "BORRAR", usuarioId: GIMNASIO })
        .success,
    ).toBe(false);
  });
});

describe("pedido de exportación (C-25)", () => {
  it("pide solo el gimnasio", () => {
    expect(pedidoExportarDatosSchema.safeParse({ gimnasioId: GIMNASIO }).success).toBe(true);
    expect(pedidoExportarDatosSchema.safeParse({}).success).toBe(false);
    expect(pedidoExportarDatosSchema.safeParse({ gimnasioId: GIMNASIO, usuarioId: GIMNASIO }).success).toBe(false);
  });
});

describe("respuestas de las funciones (C-25)", () => {
  it("valida la respuesta del borrado", () => {
    expect(respuestaBorrarCuentaSchema.safeParse({ ok: true, usuarioBorrado: false }).success).toBe(true);
    expect(respuestaBorrarCuentaSchema.safeParse({ ok: true }).success).toBe(false);
  });

  it("valida la respuesta de la exportación", () => {
    const respuesta = {
      url: "http://127.0.0.1:54321/storage/v1/object/sign/exportaciones/a.json?token=x",
      venceEn: "2026-12-08T12:15:00.000Z",
      nombreArchivo: "mis-datos-2026-12-08.json",
    };
    expect(respuestaExportarDatosSchema.safeParse(respuesta).success).toBe(true);
    expect(respuestaExportarDatosSchema.safeParse({ ...respuesta, url: "no" }).success).toBe(false);
  });

  it("valida el error con un código conocido", () => {
    expect(errorFuncionSchema.safeParse({ error: { codigo: "REINGRESO_NECESARIO" } }).success).toBe(true);
    expect(errorFuncionSchema.safeParse({ error: { codigo: "OTRO" } }).success).toBe(false);
  });
});

describe("reingreso reciente (C-25)", () => {
  const ahora = new Date("2026-12-08T12:00:00.000Z");

  it("vale dentro de los 10 minutos", () => {
    expect(MINUTOS_REINGRESO).toBe(10);
    expect(reingresoReciente("2026-12-08T11:50:00.000Z", ahora)).toBe(true);
    expect(reingresoReciente("2026-12-08T11:59:59.000Z", ahora)).toBe(true);
  });

  it("no vale pasado el plazo, sin dato o con una fecha inválida", () => {
    expect(reingresoReciente("2026-12-08T11:49:59.000Z", ahora)).toBe(false);
    expect(reingresoReciente(null, ahora)).toBe(false);
    expect(reingresoReciente(undefined, ahora)).toBe(false);
    expect(reingresoReciente("ayer", ahora)).toBe(false);
  });

  it("no acepta una fecha en el futuro más allá de un margen de reloj", () => {
    expect(reingresoReciente("2026-12-08T12:00:30.000Z", ahora)).toBe(true);
    expect(reingresoReciente("2026-12-08T12:05:00.000Z", ahora)).toBe(false);
  });
});
