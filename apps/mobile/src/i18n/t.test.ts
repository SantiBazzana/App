import { etiquetas } from "@app/shared";
import { t } from "./t";

describe("textos es-AR", () => {
  it("devuelve el texto de una clave y reemplaza variables", () => {
    expect(t("pestanas.nutricion")).toBe("Nutrición");
    expect(t("inicio.saludo", { nombre: "Santiago" })).toBe("Hola, Santiago");
  });

  it("una clave inexistente no compila", () => {
    // @ts-expect-error clave que no existe
    expect(t("inicio.noExiste")).toBe("undefined");
  });

  it("Etiqueta de un rol: viene de las etiquetas compartidas", () => {
    expect(etiquetas.rol.jefe_admin).toBe("Jefe de Administradores");
  });
});
