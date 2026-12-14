import { describe, expect, it } from "vitest";
import {
  BACKOFF_ANALISIS_IA_SEGUNDOS,
  LADO_MAXIMO_FOTO_IA_PX,
  PRECIOS_VISION,
  costoPedidoUsd,
  dimensionesJpeg,
  imagenApta,
  proximoIntentoEn,
  valoresDesdeBase,
} from "./analisis";
import { jpegDePrueba } from "./pruebas";

describe("dimensiones de un JPEG (RN-IA-02, SU-12)", () => {
  it("lee ancho y alto del SOF0", () => {
    expect(dimensionesJpeg(jpegDePrueba(1024, 768))).toEqual({ ancho: 1024, alto: 768 });
  });

  it("saltea segmentos anteriores (comentario) y lee un SOF2 progresivo", () => {
    const base = jpegDePrueba(640, 480, "hola");
    const progresivo = base.map((b, i) => (b === 0xc0 && base[i - 1] === 0xff ? 0xc2 : b));
    expect(dimensionesJpeg(progresivo)).toEqual({ ancho: 640, alto: 480 });
  });

  it("no es JPEG: devuelve null", () => {
    expect(dimensionesJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBeNull();
  });

  it("JPEG cortado antes del SOF: devuelve null", () => {
    expect(dimensionesJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xfe, 0x00]))).toBeNull();
  });

  it("acepta lado mayor de hasta 1024 px y rechaza más", () => {
    expect(LADO_MAXIMO_FOTO_IA_PX).toBe(1024);
    expect(imagenApta(jpegDePrueba(1024, 768))).toBe(true);
    expect(imagenApta(jpegDePrueba(768, 1024))).toBe(true);
    expect(imagenApta(jpegDePrueba(2048, 1536))).toBe(false);
    expect(imagenApta(jpegDePrueba(800, 1025))).toBe(false);
    expect(imagenApta(new Uint8Array([1, 2, 3]))).toBe(false);
  });
});

describe("valores desde la base (RN-IA-04)", () => {
  it("escala los valores por 100 g a los gramos estimados", () => {
    expect(valoresDesdeBase({ kcal: 230, proteinas: 17.3, carbohidratos: 10, grasas: 12.85 }, 180)).toEqual({
      kcal: 414,
      proteinas: 31.1,
      carbohidratos: 18,
      grasas: 23.1,
    });
  });

  it("redondea kcal a entero y macros a un decimal", () => {
    expect(valoresDesdeBase({ kcal: 52, proteinas: 0.3, carbohidratos: 13.81, grasas: 0.17 }, 150)).toEqual({
      kcal: 78,
      proteinas: 0.5,
      carbohidratos: 20.7,
      grasas: 0.3,
    });
  });
});

describe("costo de un pedido", () => {
  it("cobra entrada y salida por millón de tokens", () => {
    const precio = PRECIOS_VISION["anthropic/claude-haiku-5-5"];
    expect(precio).toBeDefined();
    expect(costoPedidoUsd("anthropic", "claude-haiku-5-5", 1300, 500)).toBeCloseTo(
      (1300 * 0.1 + 500 * 0.5) / 1_000_000,
      9,
    );
  });

  it("distingue proveedor y modelo", () => {
    expect(costoPedidoUsd("openai", "gpt-5.4-mini", 1_000_000, 0)).toBeCloseTo(0.75, 9);
    expect(costoPedidoUsd("google", "gemini-3.6-flash", 0, 1_000_000)).toBeCloseTo(7.5, 9);
  });

  it("el simulado no cuesta", () => {
    expect(costoPedidoUsd("simulado", "simulado", 5000, 5000)).toBe(0);
  });

  it("un modelo sin precio lanza error", () => {
    expect(() => costoPedidoUsd("anthropic", "modelo-inventado", 1, 1)).toThrow(/sin precio/);
  });

  it("todos los precios tienen fecha de verificación", () => {
    for (const precio of Object.values(PRECIOS_VISION)) {
      expect(precio.verificadoEl).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("backoff de la cola (D8)", () => {
  const ahora = new Date("2026-12-14T12:00:00Z");

  it("el 2.º intento va al minuto y el 3.º a los 5 minutos", () => {
    expect(BACKOFF_ANALISIS_IA_SEGUNDOS).toEqual([60, 300]);
    expect(proximoIntentoEn(1, ahora)?.toISOString()).toBe("2026-12-14T12:01:00.000Z");
    expect(proximoIntentoEn(2, ahora)?.toISOString()).toBe("2026-12-14T12:05:00.000Z");
  });

  it("después del 3.er intento no hay próximo", () => {
    expect(proximoIntentoEn(3, ahora)).toBeNull();
  });
});
