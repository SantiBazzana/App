import { tokensOscuro } from "@app/ui-tokens";
import { etiquetas } from "@app/shared";

describe("humo", () => {
  it("Jest resuelve los paquetes del monorepo", () => {
    expect(tokensOscuro.space4).toBe(16);
    expect(etiquetas.rol.jefe_admin).toBe("Jefe de Administradores");
  });
});
