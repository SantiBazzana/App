import { act, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { ESPERA_SESION_MS, SesionProvider, useSesion } from "./sesion";

// La espera de la sesión se prueba sobre el proveedor solo, con temporizadores falsos y sin el
// router: con la app entera los temporizadores falsos vuelven frágiles a los tests siguientes en CI.

const mockAuth: { getSession: () => Promise<unknown> } = { getSession: () => Promise.resolve({ data: { session: null } }) };

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: () => mockAuth.getSession(),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      startAutoRefresh: () => Promise.resolve(),
      stopAutoRefresh: () => Promise.resolve(),
    },
  },
}));

function Estado() {
  const { cargando, sinRespuesta } = useSesion();
  return <Text testID="estado">{`${cargando ? "cargando" : "listo"}${sinRespuesta ? " sin-respuesta" : ""}`}</Text>;
}

const abrir = () =>
  render(
    <SesionProvider>
      <Estado />
    </SesionProvider>,
  );

describe("Requirement: Arranque sin respuesta del servidor (espera de la sesión)", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("Si la sesión no responde en 10 segundos, avisa sin dar por terminada la carga; si responde después, sigue", async () => {
    let responder: (r: unknown) => void = () => {};
    mockAuth.getSession = () => new Promise((ok) => (responder = ok));
    await abrir();
    await act(async () => {
      jest.advanceTimersByTime(ESPERA_SESION_MS - 1);
    });
    expect(screen.getByTestId("estado")).toHaveTextContent("cargando");
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.getByTestId("estado")).toHaveTextContent("cargando sin-respuesta");
    await act(async () => {
      responder({ data: { session: null } });
    });
    expect(screen.getByTestId("estado")).toHaveTextContent("listo");
  });

  it("Si la sesión responde a tiempo, no avisa", async () => {
    mockAuth.getSession = () => Promise.resolve({ data: { session: null } });
    await abrir();
    await act(async () => {
      jest.advanceTimersByTime(ESPERA_SESION_MS * 2);
    });
    expect(screen.getByTestId("estado")).toHaveTextContent("listo");
  });
});
