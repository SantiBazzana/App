import { describe, expect, it } from "vitest";
import { digitoVerificadorGtin, esCodigoBarrasCanonico, normalizarCodigoBarras } from "./codigo-barras";

describe("digitoVerificadorGtin", () => {
  it("calcula el dígito de un EAN-13, un EAN-8 y un UPC-A", () => {
    expect(digitoVerificadorGtin("779058014370")).toBe(1);
    expect(digitoVerificadorGtin("9638507")).toBe(4);
    expect(digitoVerificadorGtin("01234567890")).toBe(5);
  });
});

describe("normalizarCodigoBarras", () => {
  it("deja igual un EAN-13 válido", () => {
    expect(normalizarCodigoBarras("7790580143701")).toBe("7790580143701");
    expect(normalizarCodigoBarras("7790040000018")).toBe("7790040000018");
  });

  it("deja igual un EAN-8 válido", () => {
    expect(normalizarCodigoBarras("96385074")).toBe("96385074");
  });

  it("pasa un UPC-A a EAN-13 con un 0 adelante, y los dos son el mismo producto", () => {
    expect(normalizarCodigoBarras("012345678905")).toBe("0012345678905");
    expect(normalizarCodigoBarras("0012345678905")).toBe("0012345678905");
  });

  it("expande un UPC-E (8 dígitos que no son un EAN-8 válido) a EAN-13", () => {
    // Ejemplo de la norma GS1: 04252614 → 042100005264.
    expect(normalizarCodigoBarras("04252614")).toBe("0042100005264");
  });

  it("expande los formatos de UPC-E según el penúltimo dígito", () => {
    expect(normalizarCodigoBarras("01234531")).toBe("0012300000451"); // 3
    expect(normalizarCodigoBarras("01234543")).toBe("0012340000053"); // 4
    expect(normalizarCodigoBarras("04252614")).toBe("0042100005264"); // 1
  });

  it("prefiere EAN-8 cuando el código vale como EAN-8 y como UPC-E", () => {
    expect(normalizarCodigoBarras("01234565")).toBe("01234565");
  });

  it("ignora espacios y guiones de quien lo escribe a mano", () => {
    expect(normalizarCodigoBarras(" 779 0580-143701 ")).toBe("7790580143701");
  });

  it("rechaza un dígito verificador incorrecto", () => {
    expect(normalizarCodigoBarras("7790580143702")).toBeNull();
    expect(normalizarCodigoBarras("96385075")).toBeNull();
  });

  it("rechaza largos que no son 8, 12 ni 13, letras y vacío", () => {
    for (const malo of ["", "12345", "779058014370", "77905801437011", "77905801437AB", "abcdefgh"]) {
      expect(normalizarCodigoBarras(malo)).toBeNull();
    }
  });

  it("rechaza lo que no es texto", () => {
    expect(normalizarCodigoBarras(undefined)).toBeNull();
    expect(normalizarCodigoBarras(7790580143701)).toBeNull();
  });
});

describe("esCodigoBarrasCanonico", () => {
  it("acepta solo 8 o 13 dígitos con dígito verificador correcto", () => {
    expect(esCodigoBarrasCanonico("7790580143701")).toBe(true);
    expect(esCodigoBarrasCanonico("96385074")).toBe(true);
    expect(esCodigoBarrasCanonico("012345678905")).toBe(false);
    expect(esCodigoBarrasCanonico("7790580143702")).toBe(false);
  });
});
