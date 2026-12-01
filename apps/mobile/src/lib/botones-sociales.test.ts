import { botonesSociales } from "./botones-sociales";

describe("Requirement: Inicio de sesión con Google y Apple (qué botones se ven)", () => {
  it("Botones en iOS: Apple y Google", () => {
    expect(botonesSociales("ios", true)).toEqual({ apple: true, google: true });
  });

  it("En Android no se ofrece Apple", () => {
    expect(botonesSociales("android", true)).toEqual({ apple: false, google: true });
  });

  it("Sin Google configurado en el cliente, ninguno", () => {
    expect(botonesSociales("ios", false)).toEqual({ apple: false, google: false });
  });

  it("En la web de desarrollo, ninguno", () => {
    expect(botonesSociales("web", true)).toEqual({ apple: false, google: false });
  });
});
