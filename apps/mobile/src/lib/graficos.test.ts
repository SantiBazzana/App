import { marcasDelEje } from "./graficos";

describe("marcas del eje de los gráficos", () => {
  it("desde cero con pasos redondos que cubren el máximo", () => {
    expect(marcasDelEje(0, 10_400)).toEqual([0, 5000, 10000, 15000]);
    expect(marcasDelEje(0, 52)).toEqual([0, 20, 40, 60]);
  });

  it("todo en cero: un eje mínimo", () => {
    expect(marcasDelEje(0, 0)).toEqual([0, 1]);
  });

  it("rango sin cero para la evolución", () => {
    expect(marcasDelEje(101, 120)).toEqual([100, 110, 120]);
  });

  it("un solo valor: un rango alrededor", () => {
    const marcas = marcasDelEje(100, 100);
    expect(marcas[0]).toBeLessThan(100);
    expect(marcas.at(-1)).toBeGreaterThan(100);
  });
});
