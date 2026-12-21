import { tokensOscuro } from "@app/ui-tokens";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AparienciaProvider } from "@/tema/apariencia";
import { Boton, type VarianteBoton } from "./Boton";
import { SelectorSegmentado } from "./Basicos";
import { TabBar } from "./TabBar";

const conApariencia = (ui: React.ReactElement) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <AparienciaProvider tema="oscuro" escala={1} colorAcento="#ff7a3d">
      {ui}
    </AparienciaProvider>
  </SafeAreaProvider>
);

const estiloDe = (el: ReturnType<typeof screen.getByRole>) => {
  const style = el.props.style;
  return StyleSheet.flatten(typeof style === "function" ? style({ pressed: false }) : style);
};

describe("Componentes base", () => {
  it.each<VarianteBoton>(["primario", "secundario", "fantasma", "peligro"])(
    "Botón %s: alto mínimo 48 y color de la marca en el primario",
    async (variante) => {
      await render(conApariencia(<Boton etiqueta="Probar" variante={variante} />));
      const estilo = estiloDe(screen.getByRole("button", { name: "Probar" }));
      expect(estilo.minHeight).toBeGreaterThanOrEqual(48);
      if (variante === "primario") expect(estilo.backgroundColor).toBe("#ff7a3d");
    },
  );

  it("Botón grande: alto mínimo 56", async () => {
    await render(conApariencia(<Boton etiqueta="Grande" grande />));
    expect(estiloDe(screen.getByRole("button", { name: "Grande" })).minHeight).toBe(tokensOscuro.touchPrimary);
  });

  it("Botón deshabilitado: no dispara la acción", async () => {
    const onPress = jest.fn();
    await render(conApariencia(<Boton etiqueta="Guardar" disabled onPress={onPress} />));
    await fireEvent.press(screen.getByRole("button", { name: "Guardar" }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it("Selector segmentado: opciones de 48 o más y cambio de valor", async () => {
    const onCambio = jest.fn();
    await render(
      conApariencia(
        <SelectorSegmentado
          etiqueta="Unidad de peso"
          opciones={[{ valor: "kg", etiqueta: "kg" }, { valor: "lb", etiqueta: "lb" }]}
          seleccionado="kg"
          onCambio={onCambio}
        />,
      ),
    );
    const lb = screen.getByRole("radio", { name: "lb" });
    expect(estiloDe(lb).minHeight).toBeGreaterThanOrEqual(48);
    await fireEvent.press(lb);
    expect(onCambio).toHaveBeenCalledWith("lb");
  });
});

describe("TabBar", () => {
  const pestanas = [
    { nombre: "inicio", etiqueta: "Inicio", icono: "home-outline" },
    { nombre: "nutricion", etiqueta: "Nutrición", icono: "food-apple-outline" },
  ] as const;
  const routes = [{ key: "a", name: "inicio" }, { key: "b", name: "nutricion" }];

  it("usa la etiqueta corta a la vista y la completa para accesibilidad", async () => {
    const corta = [{ nombre: "inicio", etiqueta: "Entrenamiento", etiquetaCorta: "Entrenar", icono: "dumbbell" }] as const;
    await render(conApariencia(<TabBar pestanas={corta} state={{ index: 0, routes: [{ key: "a", name: "inicio" }] }} irA={jest.fn()} />));
    expect(screen.getByText("Entrenar")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Entrenamiento" })).toBeTruthy();
  });

  it("marca la pestaña activa y navega al tocar otra", async () => {
    const navigate = jest.fn();
    await render(conApariencia(<TabBar pestanas={pestanas} state={{ index: 0, routes }} irA={navigate} />));
    expect(screen.getByRole("tab", { name: "Inicio" }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole("tab", { name: "Nutrición" }).props.accessibilityState.selected).toBe(false);
    await fireEvent.press(screen.getByRole("tab", { name: "Nutrición" }));
    expect(navigate).toHaveBeenCalledWith("nutricion");
  });
});
