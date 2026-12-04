import { coincide, conLetras, etiquetaFiltro, letraDe, resaltar } from "./lista-ejercicios";

describe("Resaltado de la búsqueda sin acentos", () => {
  it("resalta la coincidencia aunque el nombre tenga acento", () => {
    expect(resaltar("Curl de bíceps con barra", "biceps")).toEqual([
      { texto: "Curl de ", marcado: false },
      { texto: "bíceps", marcado: true },
      { texto: " con barra", marcado: false },
    ]);
  });
  it("al principio y sin distinguir mayúsculas", () => {
    expect(resaltar("Bíceps en polea alta", " BICEPS ")).toEqual([
      { texto: "Bíceps", marcado: true },
      { texto: " en polea alta", marcado: false },
    ]);
  });
  it("sin coincidencia exacta (error de tipeo) o sin texto: nada resaltado", () => {
    expect(resaltar("Dominadas supinas", "biceps")).toEqual([{ texto: "Dominadas supinas", marcado: false }]);
    expect(resaltar("Dominadas", "")).toEqual([{ texto: "Dominadas", marcado: false }]);
  });
});

describe("Lista A–Z", () => {
  it("letra inicial sin acentos", () => {
    expect(letraDe("Élévation")).toBe("E");
    expect(letraDe("ñandú")).toBe("Ñ");
    expect(letraDe("3/4 sentadilla")).toBe("#");
  });
  it("intercala una cabecera por letra", () => {
    const items = conLetras([{ id: "1", nombre: "Abdominal" }, { id: "2", nombre: "Aducción" }, { id: "3", nombre: "Buenos días" }]);
    expect(items.map((i) => (i.tipo === "letra" ? i.letra : i.ejercicio.id))).toEqual(["A", "1", "2", "B", "3"]);
  });
});

describe("Etiqueta del chip de filtro", () => {
  it("sin valores: el nombre del filtro; uno: el valor; más: el primero +N", () => {
    expect(etiquetaFiltro("Músculo", [])).toBe("Músculo");
    expect(etiquetaFiltro("Músculo", ["Hombros"])).toBe("Hombros");
    expect(etiquetaFiltro("Músculo", ["Hombros", "Trapecios"])).toBe("Hombros +1");
  });
});

describe("coincide (C-16, D9: búsqueda sin conexión)", () => {
  it("busca sin acentos ni mayúsculas, en cualquier parte del nombre", () => {
    expect(coincide("Dominadas asistidas en máquina", "MAQUINA")).toBe(true);
    expect(coincide("Dominadas", "domin")).toBe(true);
    expect(coincide("Press de banca", "sentadilla")).toBe(false);
    expect(coincide("Press de banca", "  ")).toBe(true);
  });
});
