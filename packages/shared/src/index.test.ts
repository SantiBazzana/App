import { describe, expect, it } from "vitest";
import { NOMBRE_PAQUETE } from "./index";

describe("@app/shared", () => {
  it("exporta su punto de entrada", () => {
    expect(NOMBRE_PAQUETE).toBe("@app/shared");
  });
});
