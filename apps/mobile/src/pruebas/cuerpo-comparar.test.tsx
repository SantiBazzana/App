import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { FotoProgreso } from "@app/shared";
import CompararFotos from "@/app/cuerpo-comparar";
import type { DatosCuerpo } from "@/lib/cuerpo";
import { AparienciaProvider } from "@/tema/apariencia";

// Comparar (C-34): dos fechas con la misma pose y el peso de cada día, sin router.

const mockDatos: { datos: DatosCuerpo } = { datos: { mediciones: [], valoresDeZona: [], zonas: [], fotos: [] } };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("expo-router", () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock("@/estado/cuerpo", () => ({
  useCuerpo: () => ({ data: mockDatos.datos }),
  useUrlsDeFotosProgreso: (rutas: string[]) => ({ data: Object.fromEntries(rutas.map((r) => [r, `https://fotos.test/${r}`])) }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({ preferencias: { unidadPeso: "kg", tema: "oscuro", escala: 1, entrenosVisibles: false }, perfil: null, cambiar: () => {} }),
}));

const foto = (id: string, fecha: string, pose: FotoProgreso["pose"]): FotoProgreso => ({ id, fecha, pose, storage_path: `yo/norte/${id}.jpg`, confirmada_en: `${fecha}T10:00:00Z` });
const peso = (id: string, fecha: string, peso_kg: number) => ({ id, fecha, peso_kg, grasa_pct: null, cintura_cm: null, cadera_cm: null, brazo_cm: null, pierna_cm: null, nota: null });

const montar = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AparienciaProvider tema="oscuro" escala={1} colorAcento={null}>
        <CompararFotos />
      </AparienciaProvider>
    </QueryClientProvider>,
  );

describe("Comparar fotos", () => {
  it("con fotos de una sola fecha pide más", async () => {
    mockDatos.datos = { mediciones: [], valoresDeZona: [], zonas: [], fotos: [foto("f1", "2026-12-14", "frente")] };
    await montar();
    expect(await screen.findByText(/al menos dos fechas/)).toBeTruthy();
  });

  it("por defecto compara la más vieja con la más nueva y muestra el peso de cada día", async () => {
    mockDatos.datos = {
      mediciones: [peso("m1", "2026-09-01", 82), peso("m2", "2026-12-14", 79.2)],
      valoresDeZona: [],
      zonas: [],
      fotos: [foto("f1", "2026-09-01", "frente"), foto("f2", "2026-12-14", "frente")],
    };
    await montar();
    expect(await screen.findByTestId("par-comparar")).toBeTruthy();
    expect(screen.getByText("Peso ese día: 82 kg")).toBeTruthy();
    expect(screen.getByText("Peso ese día: 79,2 kg")).toBeTruthy();
    expect(screen.queryByTestId("aviso-pose-distinta")).toBeNull();
  });

  it("si la pose no está en las dos fechas, avisa y muestra la primera de cada una", async () => {
    mockDatos.datos = {
      mediciones: [],
      valoresDeZona: [],
      zonas: [],
      fotos: [foto("f1", "2026-09-01", "frente"), foto("f2", "2026-12-14", "perfil")],
    };
    await montar();
    expect(await screen.findByTestId("aviso-pose-distinta")).toBeTruthy();
    fireEvent.press(screen.getByText("Perfil"));
    expect(screen.getByTestId("aviso-pose-distinta")).toBeTruthy();
  });
});
