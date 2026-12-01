import { elegirCadenaActiva } from "./elegir-cadena";

const norte = { id: "norte", nombre: "Cadena Norte" };
const sur = { id: "sur", nombre: "Cadena Sur" };

describe("Requirement: Elección de la cadena activa", () => {
  it("Una sola cadena", () => {
    expect(elegirCadenaActiva([norte], null)).toBe("norte");
  });

  it("Última cadena usada", () => {
    expect(elegirCadenaActiva([norte, sur], "sur")).toBe("sur");
  });

  it("Membresía dada de baja: pasa a otra cadena activa", () => {
    expect(elegirCadenaActiva([sur], "norte")).toBe("sur");
  });

  it("Sin cadenas: ninguna", () => {
    expect(elegirCadenaActiva([], "norte")).toBeNull();
  });

  it("Sin última usada: la primera por nombre", () => {
    expect(elegirCadenaActiva([sur, norte], null)).toBe("norte");
  });
});
