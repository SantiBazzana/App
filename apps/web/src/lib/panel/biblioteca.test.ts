import { describe, expect, it } from "vitest";
import { codigoLegible, filtrosDeBiblioteca, fotoValida, urlDeBiblioteca, urlDeMaquina } from "./biblioteca";

describe("filtros de la Biblioteca (C-38, design D1–D2)", () => {
  it("Sin parámetros: ejercicios, página 1, sin filtros", () => {
    expect(filtrosDeBiblioteca({}, true)).toEqual({
      vista: "ejercicios",
      busqueda: "",
      equipamiento: null,
      musculo: null,
      tipo: null,
      sedeId: null,
      pagina: 1,
    });
  });

  it("Lo que no se entiende vuelve al valor por defecto", () => {
    const f = filtrosDeBiblioteca({ vista: "otra", equipamiento: "cohete", musculo: "alas", tipo: "x", sede: "no-uuid", pagina: "-3" }, true);
    expect(f).toMatchObject({ vista: "ejercicios", equipamiento: null, musculo: null, tipo: null, sedeId: null, pagina: 1 });
  });

  it("Sin el módulo no hay pestaña de máquinas", () => {
    expect(filtrosDeBiblioteca({ vista: "maquinas" }, true).vista).toBe("maquinas");
    expect(filtrosDeBiblioteca({ vista: "maquinas" }, false).vista).toBe("ejercicios");
  });

  it("La URL omite los valores por defecto", () => {
    expect(urlDeBiblioteca("cadena-norte", { vista: "ejercicios", pagina: 1 })).toBe("/panel/cadena-norte/biblioteca");
    expect(urlDeBiblioteca("cadena-norte", { vista: "maquinas", sedeId: "c0000000-0000-4000-8000-000000000001" })).toBe(
      "/panel/cadena-norte/biblioteca?vista=maquinas&sede=c0000000-0000-4000-8000-000000000001",
    );
    expect(urlDeBiblioteca("cadena-norte", { busqueda: "prensa 45°", musculo: "gluteos", pagina: 2 })).toBe(
      "/panel/cadena-norte/biblioteca?q=prensa+45%C2%B0&musculo=gluteos&pagina=2",
    );
  });
});

describe("código y QR de una máquina (design D4)", () => {
  it("El código se lee en grupos de cuatro", () => {
    expect(codigoLegible("K7P2QX9MHT4W")).toBe("K7P2 QX9M HT4W");
  });

  it("El QR lleva la página pública /m/<código>", () => {
    expect(urlDeMaquina("https://panel.ejemplo.test", "K7P2QX9MHT4W")).toBe("https://panel.ejemplo.test/m/K7P2QX9MHT4W");
  });

  it("La foto: PNG, JPEG o WebP de hasta 2 MB", () => {
    expect(fotoValida({ type: "image/webp", size: 2 * 1024 * 1024 })).toBe(true);
    expect(fotoValida({ type: "image/png", size: 2 * 1024 * 1024 + 1 })).toBe(false);
    expect(fotoValida({ type: "image/svg+xml", size: 10 })).toBe(false);
  });
});
