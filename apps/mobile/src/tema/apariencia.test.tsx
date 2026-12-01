import { tokensClaro, tokensOscuro } from "@app/ui-tokens";
import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { AparienciaProvider, resolverApariencia, useApariencia } from "./apariencia";

describe("Requirement: Tema oscuro por defecto y claro opcional", () => {
  it("Primer uso: tema oscuro", () => {
    const a = resolverApariencia({ tema: "oscuro", escala: 1, colorAcento: null });
    expect(a.tokens.colorBg).toBe(tokensOscuro.colorBg);
  });

  it("Cambio a tema claro", () => {
    const a = resolverApariencia({ tema: "claro", escala: 1, colorAcento: null });
    expect(a.tokens.colorBg).toBe(tokensClaro.colorBg);
  });

  it("los componentes leen la apariencia del proveedor", async () => {
    function Fondo() {
      const { tokens } = useApariencia();
      return <Text>{tokens.colorBg}</Text>;
    }
    await render(
      <AparienciaProvider tema="claro" escala={1} colorAcento={null}>
        <Fondo />
      </AparienciaProvider>,
    );
    expect(screen.getByText(tokensClaro.colorBg)).toBeTruthy();
  });
});

describe("Requirement: Tamaño de texto ajustable", () => {
  it("Texto grande: 16 → 18,4", () => {
    expect(resolverApariencia({ tema: "oscuro", escala: 1.15, colorAcento: null }).texto.textMd).toBe(18.4);
  });
});

describe("Requirement: Color de la cadena activa", () => {
  it("Cadena con color propio", () => {
    const a = resolverApariencia({ tema: "oscuro", escala: 1, colorAcento: "#ff7a3d" });
    expect(a.tokens.brandAccent).toBe("#ff7a3d");
    expect(a.tokens.macroProtein).toBe(tokensOscuro.macroProtein);
  });

  it("Sin cadena activa o color inválido: colores de la plataforma", () => {
    expect(resolverApariencia({ tema: "oscuro", escala: 1, colorAcento: null }).tokens.brandAccent).toBe(
      tokensOscuro.brandAccent,
    );
    expect(resolverApariencia({ tema: "oscuro", escala: 1, colorAcento: "naranja" }).tokens.brandAccent).toBe(
      tokensOscuro.brandAccent,
    );
  });
});
