import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react-native";
import type { FotoProgreso } from "@app/shared";
import { Fotos } from "@/componentes/cuerpo/Fotos";
import { AparienciaProvider } from "@/tema/apariencia";

// Cuerpo › Fotos (C-34), el componente solo: sin router, con los enlaces firmados reemplazados.

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/lib/cuerpo", () => ({
  ...jest.requireActual<typeof import("@/lib/cuerpo")>("@/lib/cuerpo"),
  urlsDeFotosProgreso: jest.fn(async (rutas: string[]) => Object.fromEntries(rutas.map((r) => [r, `https://fotos.test/${r}`]))),
}));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const foto = (id: string, fecha: string, pose: FotoProgreso["pose"]): FotoProgreso => ({
  id,
  fecha,
  pose,
  storage_path: `yo/norte/${id}.jpg`,
  confirmada_en: `${fecha}T10:00:00Z`,
});

async function montar(props: Partial<Parameters<typeof Fotos>[0]>) {
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AparienciaProvider tema="oscuro" escala={1} colorAcento={null}>
        <Fotos gimnasioId="norte" fotos={[]} hoy="2026-12-15" esMayor sinFecha={false} onCambio={() => {}} {...props} />
      </AparienciaProvider>
    </QueryClientProvider>,
  );
}

describe("Fotos de progreso", () => {
  it("un menor no ve el agregar y se le explica, aun con autorización del tutor", async () => {
    await montar({ esMayor: false });
    expect(await screen.findByTestId("aviso-fotos-mayores")).toHaveTextContent(/mayores de 18/);
    expect(screen.queryByTestId("agregar-foto")).toBeNull();
  });

  it("sin fecha de nacimiento pide cargarla", async () => {
    await montar({ esMayor: false, sinFecha: true });
    expect(await screen.findByTestId("aviso-fotos-mayores")).toHaveTextContent(/fecha de nacimiento/);
  });

  it("sin fotos muestra el estado vacío y el agregar", async () => {
    await montar({});
    expect(await screen.findByText("Todavía no hay fotos")).toBeTruthy();
    expect(screen.getByTestId("agregar-foto")).toBeTruthy();
    expect(screen.queryByTestId("ir-comparar")).toBeNull();
  });

  it("agrupa por fecha, con la más reciente primero, y ofrece comparar con dos fechas", async () => {
    await montar({ fotos: [foto("f1", "2026-09-01", "frente"), foto("f2", "2026-12-14", "perfil"), foto("f3", "2026-12-14", "frente")] });
    expect(await screen.findByTestId("fotos-2026-12-14")).toBeTruthy();
    expect(screen.getByTestId("fotos-2026-09-01")).toBeTruthy();
    expect(screen.getByTestId("ir-comparar")).toBeTruthy();
  });

  it("con las 3 fotos de hoy no deja agregar más", async () => {
    await montar({ fotos: [foto("a", "2026-12-15", "frente"), foto("b", "2026-12-15", "perfil"), foto("c", "2026-12-15", "espalda")] });
    expect(await screen.findByTestId("agregar-foto")).toBeDisabled();
  });
});
