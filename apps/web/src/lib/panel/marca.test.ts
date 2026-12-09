import { contraste, CONTRASTE_MINIMO } from "@app/ui-tokens";
import { describe, expect, it } from "vitest";
import { estiloDeMarca, inicial } from "./marca";

describe("Requirement: Marca de la cadena en el panel", () => {
  it("Cadena con color propio: escribe los cinco --brand-* con contraste suficiente", () => {
    const estilo = estiloDeMarca("#ff7a3d", "oscuro");
    expect(estilo["--brand-accent"]).toBe("#ff7a3d");
    expect(Object.keys(estilo).sort()).toEqual(
      ["--brand-accent", "--brand-accent-hover", "--brand-accent-soft", "--brand-accent-text", "--brand-on-accent"].sort(),
    );
    expect(contraste(estilo["--brand-on-accent"] ?? "", "#ff7a3d")).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
  });

  it("en tema claro el texto del acento cambia para seguir siendo legible", () => {
    const oscuro = estiloDeMarca("#4cc3ff", "oscuro");
    const claro = estiloDeMarca("#4cc3ff", "claro");
    expect(claro["--brand-accent"]).toBe("#4cc3ff");
    expect(claro["--brand-accent-text"]).not.toBe(oscuro["--brand-accent-text"]);
  });

  it("Cadena sin color: no pisa los tokens de la plataforma", () => {
    expect(estiloDeMarca(null, "oscuro")).toEqual({});
  });

  it("un color inválido se ignora", () => {
    expect(estiloDeMarca("naranja", "oscuro")).toEqual({});
  });

  it("Cadena sin logo: la inicial del nombre", () => {
    expect(inicial("norte Fit")).toBe("N");
    expect(inicial("  Ébano Gym")).toBe("É");
    expect(inicial("")).toBe("?");
  });
});
