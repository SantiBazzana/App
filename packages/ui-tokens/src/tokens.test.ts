import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generarTokensTs, RUTA_CSS, RUTA_SALIDA } from "../scripts/generar-tokens.ts";
import { aplicarMarca, tamaniosDeTexto, tokensClaro, tokensOscuro } from "./index";

describe("Requirement: Una sola fuente de verdad", () => {
  it("el archivo generado coincide con design-system/tokens.css", () => {
    // Normaliza fines de línea: en Windows git puede hacer checkout con CRLF.
    const lf = (texto: string) => texto.replace(/\r\n/g, "\n");
    const esperado = generarTokensTs(lf(readFileSync(RUTA_CSS, "utf8")));
    const actual = lf(readFileSync(RUTA_SALIDA, "utf8"));
    expect(actual, "Tokens desactualizados: corré `pnpm --filter @app/ui-tokens generar`").toBe(esperado);
  });

  it("falla con un error explícito ante un valor que no sabe convertir", () => {
    expect(() => generarTokensTs(":root { --raro: clamp(1px, 2vw, 3px); }")).toThrow(/--raro/);
  });
});

describe("Requirement: Temas oscuro y claro", () => {
  it("Color de fondo por tema", () => {
    expect(tokensOscuro.colorBg).toBe("#0e0f11");
    expect(tokensClaro.colorBg).toBe("#f5f6f8");
  });

  it("Herencia de valores", () => {
    expect(tokensClaro.radiusMd).toBe(10);
    expect(tokensClaro.radiusMd).toBe(tokensOscuro.radiusMd);
  });

  it("las referencias var() se resuelven dentro de cada tema", () => {
    expect(tokensOscuro.setNormal).toBe(tokensOscuro.colorTextMuted);
    expect(tokensClaro.setNormal).toBe(tokensClaro.colorTextMuted);
    expect(tokensClaro.setNormal).not.toBe(tokensOscuro.setNormal);
  });
});

describe("Requirement: Valores utilizables en React Native", () => {
  it("Espaciado numérico", () => {
    expect(tokensOscuro.space4).toBe(16);
    expect(tokensOscuro.touchPrimary).toBe(56);
  });

  it("Color con transparencia", () => {
    expect(tokensOscuro.brandAccentSoft).toBe("rgba(184, 242, 58, 0.14)");
  });

  it("duraciones en milisegundos", () => {
    expect(tokensOscuro.durationBase).toBe(200);
  });
});

describe("Requirement: Escala de texto ajustable", () => {
  it("Texto grande", () => {
    expect(tamaniosDeTexto(1.15).textMd).toBe(18.4);
  });

  it("Escala normal", () => {
    expect(tamaniosDeTexto(1)).toMatchObject({ textXs: 12, textMd: 16, textDisplay: 48 });
  });
});

describe("Requirement: Marca del gimnasio", () => {
  it("Acento del gimnasio", () => {
    const r = aplicarMarca(tokensOscuro, "#FF7A3D", "oscuro");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valor.tokens.brandAccent).toBe("#ff7a3d");
    expect(r.valor.tokens.brandAccentSoft).toBe("rgba(255, 122, 61, 0.14)");
    expect(r.valor.tokens.macroProtein).toBe(tokensOscuro.macroProtein);
    expect(r.valor.tokens.colorBg).toBe(tokensOscuro.colorBg);
  });

  it("Color inválido", () => {
    expect(aplicarMarca(tokensOscuro, "naranja", "oscuro")).toEqual({ ok: false, codigo: "COLOR_INVALIDO" });
  });
});

describe("Requirement: Contraste del texto sobre el acento", () => {
  it("Acento claro", () => {
    const r = aplicarMarca(tokensOscuro, "#b8f23a", "oscuro");
    expect(r.ok && r.valor.tokens.brandOnAccent).toBe("#0e0f11");
    expect(r.ok && r.valor.contrasteSobreAcento).toBeGreaterThan(4.5);
  });

  it("Acento oscuro", () => {
    const r = aplicarMarca(tokensOscuro, "#1d3a8a", "oscuro");
    expect(r.ok && r.valor.tokens.brandOnAccent).toBe("#ffffff");
  });

  it("el acento como texto llega a 4,5:1 sobre la superficie en tema claro", () => {
    const r = aplicarMarca(tokensClaro, "#b8f23a", "claro");
    expect(r.ok && r.valor.contrasteTextoSobreSuperficie).toBeGreaterThanOrEqual(4.5);
  });
});
