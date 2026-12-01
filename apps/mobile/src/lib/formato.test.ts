import { formatearPeso } from "./formato";

describe("Requirement: Unidad de peso de presentación", () => {
  it("Cambio de unidad: 100 kg guardados se ven como 220,5 lb", () => {
    expect(formatearPeso(100, "lb")).toBe("220,5 lb");
  });

  it("En kilos se muestra el valor guardado con coma decimal", () => {
    expect(formatearPeso(82.5, "kg")).toBe("82,5 kg");
    expect(formatearPeso(100, "kg")).toBe("100 kg");
  });
});
