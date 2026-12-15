import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { HojaCompartir } from "@/componentes/social/HojaCompartir";
import Social from "@/app/social";
import Activar from "@/app/social/activar";
import Ajustes from "@/app/social/ajustes";
import Buscar from "@/app/social/buscar";
import Lista from "@/app/social/lista";
import Perfil from "@/app/social/perfil/[id]";
import * as lib from "@/lib/social";

// Social (C-46) con el router real: un test por escenario de la spec social-en-la-app. La red se
// reemplaza por dobles; la validación de @app/shared es la real.

const mockDatos: {
  red: boolean;
  fecha: string | null;
  tutor: boolean;
} = { red: true, fecha: "1990-05-05", tutor: false };
const mockRetirar = jest.fn(async () => ({ ok: true }));

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/offline/red", () => ({
  ...jest.requireActual<typeof import("@/offline/red")>("@/offline/red"),
  hayRed: async () => mockDatos.red,
}));
jest.mock("@/estado/ejercicios", () => ({
  useContextoEjercicios: () => ({ gimnasioId: "g1", usuarioId: "u1", soloLectura: false }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({ preferencias: { unidadPeso: "kg" } }),
}));
jest.mock("@/estado/consentimientos", () => ({
  useConsentimientos: () => ({
    edad: { fechaNacimiento: mockDatos.fecha, tutorAutorizadoEn: mockDatos.tutor ? "2026-12-01" : null },
    faltaFechaNacimiento: !mockDatos.fecha,
    autorizadoPorTutor: mockDatos.tutor,
    recargar: () => {},
    retirar: mockRetirar,
  }),
}));
jest.mock("@/lib/social", () => {
  const real = jest.requireActual<typeof import("@/lib/social")>("@/lib/social");
  return {
    ...real,
    miPerfilSocial: jest.fn(),
    feedSocial: jest.fn(async () => []),
    buscarPerfiles: jest.fn(async () => []),
    verPerfil: jest.fn(),
    listaSocial: jest.fn(async () => []),
    activarSocial: jest.fn(async () => undefined),
    cambiarAlias: jest.fn(async () => undefined),
    accionSobrePerfil: jest.fn(async () => undefined),
    vistaPrevia: jest.fn(),
    publicar: jest.fn(async () => undefined),
    borrarPublicacion: jest.fn(async () => undefined),
  };
});

const mock = (clave: keyof typeof lib) => jest.requireMock<Record<string, jest.Mock>>("@/lib/social")[clave]!;
const ID = "a4600000-0000-4000-8000-000000000002";
const propio = { id: "a4600000-0000-4000-8000-000000000001", alias: "Sofi", seguidores: 12, seguidos: 8, bloqueados: 1 };
const ajeno = { id: ID, alias: "Toro.83", seguidores: 24, seguidos: 15, loSigo: false, esMio: false };
const datos = { fecha: "2026-12-10", duracionS: 3480, ejercicios: 6, series: 18, volumenKg: 4320, records: 2 };
const publicacion = { id: "p1", perfilId: ID, alias: "Toro.83", mia: false, tipo: "entrenamiento", datos, creadoEn: "2026-12-10T19:00:00Z" };

beforeEach(() => {
  jest.clearAllMocks();
  mockDatos.red = true;
  mockDatos.fecha = "1990-05-05";
  mockDatos.tutor = false;
  mock("miPerfilSocial").mockResolvedValue(propio);
  mock("feedSocial").mockResolvedValue([]);
});

function abrir(url: string, extra: Record<string, () => React.ReactElement> = {}) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } } });
  return renderRouter(
    {
      _layout: () => (
        <QueryClientProvider client={cliente}>
          <Slot />
        </QueryClientProvider>
      ),
      perfil: () => <></>,
      "social/index": Social,
      "social/activar": Activar,
      "social/ajustes": Ajustes,
      "social/buscar": Buscar,
      "social/lista": Lista,
      "social/perfil/[id]": Perfil,
      "tutor-email": () => <></>,
      ...extra,
    },
    { initialUrl: url },
  );
}

describe("entrada a Social", () => {
  it("sin activar explica qué se comparte y qué nunca, con el botón para activarlo", async () => {
    mock("miPerfilSocial").mockResolvedValue(null);
    await abrir("/social");
    expect(await screen.findByText("Nunca se comparte")).toBeTruthy();
    expect(screen.getByTestId("activar-social")).toBeTruthy();
    expect(lib.feedSocial).not.toHaveBeenCalled();
  });

  it("sin conexión avisa y no ofrece acciones", async () => {
    mockDatos.red = false;
    await abrir("/social");
    expect(await screen.findByText("Sin conexión")).toBeTruthy();
    expect(screen.queryByTestId("activar-social")).toBeNull();
    expect(screen.queryByTestId("ir-buscar")).toBeNull();
  });

  it("activo muestra el feed con los accesos", async () => {
    mock("feedSocial").mockResolvedValue([publicacion]);
    await abrir("/social");
    expect(await screen.findByTestId("publicacion-p1")).toBeTruthy();
    expect(screen.getByText("12 seguidores")).toBeTruthy();
    expect(screen.getByText("4.320 kg")).toBeTruthy();
    expect(screen.queryByTestId("borrar-p1")).toBeNull();
  });

  it("una publicación propia se borra con confirmación", async () => {
    mock("feedSocial").mockResolvedValue([{ ...publicacion, mia: true }]);
    await abrir("/social");
    await fireEvent.press(await screen.findByTestId("borrar-p1"));
    expect(lib.borrarPublicacion).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("confirmar-borrar"));
    await waitFor(() => expect(lib.borrarPublicacion).toHaveBeenCalledWith("p1"));
  });
});

describe("activación", () => {
  it("avisa que el alias no puede ser ofensivo y activa solo con alias y aceptación", async () => {
    await abrir("/social/activar");
    expect(await screen.findByText(/No puede ser ofensivo/)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("alias"), "Toro.83");
    await fireEvent.press(screen.getByTestId("confirmar-activar"));
    expect(lib.activarSocial).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("aceptar-social"));
    await fireEvent.press(screen.getByTestId("confirmar-activar"));
    await waitFor(() => expect(lib.activarSocial).toHaveBeenCalledWith("g1", "Toro.83"));
  });

  it("con el alias en uso lo dice y deja el formulario como estaba", async () => {
    mock("activarSocial").mockRejectedValueOnce({ message: "ALIAS_EN_USO" });
    await abrir("/social/activar");
    await fireEvent.changeText(await screen.findByTestId("alias"), "Lucía");
    await fireEvent.press(screen.getByTestId("aceptar-social"));
    await fireEvent.press(screen.getByTestId("confirmar-activar"));
    expect(await screen.findByText("Ese alias ya lo usa otro socio. Probá con otro.")).toBeTruthy();
    expect(screen.getByTestId("alias").props.value).toBe("Lucía");
  });

  it("un menor sin autorización no puede activar y puede pedirla", async () => {
    mockDatos.fecha = "2012-01-01";
    await abrir("/social/activar");
    expect(await screen.findByTestId("social-menor")).toBeTruthy();
    expect(screen.getByTestId("pedir-autorizacion")).toBeTruthy();
    expect(screen.queryByTestId("alias")).toBeNull();
  });

  it("un menor autorizado sí ve el formulario", async () => {
    mockDatos.fecha = "2012-01-01";
    mockDatos.tutor = true;
    await abrir("/social/activar");
    expect(await screen.findByTestId("alias")).toBeTruthy();
  });
});

describe("buscar, seguir y bloquear", () => {
  it("busca desde 3 letras y sigue desde el resultado", async () => {
    mock("buscarPerfiles").mockResolvedValue([{ id: ID, alias: "Toro.83", loSigo: false }]);
    await abrir("/social/buscar");
    await fireEvent.changeText(screen.getByTestId("buscar-alias"), "to");
    expect(lib.buscarPerfiles).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByTestId("buscar-alias"), "tor");
    await fireEvent.press(await screen.findByTestId("seguir-Toro.83"));
    await waitFor(() => expect(lib.accionSobrePerfil).toHaveBeenCalledWith("g1", "seguir_social", ID));
  });

  it("bloquea solo si se confirma", async () => {
    mock("verPerfil").mockResolvedValue(ajeno);
    await abrir(`/social/perfil/${ID}`);
    await fireEvent.press(await screen.findByTestId("bloquear"));
    expect(screen.getByText("Se dejan de seguir y ninguno va a ver al otro. No le avisamos.")).toBeTruthy();
    expect(lib.accionSobrePerfil).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("confirmar-bloquear"));
    await waitFor(() => expect(lib.accionSobrePerfil).toHaveBeenCalledWith("g1", "bloquear_social", ID));
  });

  it("desbloquea desde la lista de bloqueados", async () => {
    mock("listaSocial").mockResolvedValue([{ id: ID, alias: "Rulo" }]);
    await abrir("/social/lista?lado=bloqueados");
    await fireEvent.press(await screen.findByTestId("accion-Rulo"));
    await waitFor(() => expect(lib.accionSobrePerfil).toHaveBeenCalledWith("g1", "desbloquear_social", ID));
  });
});

describe("desactivar", () => {
  it("dice qué se borra y retira el consentimiento solo al confirmar", async () => {
    await abrir("/social/ajustes");
    await fireEvent.press(await screen.findByTestId("desactivar"));
    expect(screen.getByText(/Se borran tus publicaciones/)).toBeTruthy();
    expect(mockRetirar).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("confirmar-desactivar"));
    await waitFor(() => expect(mockRetirar).toHaveBeenCalledWith("perfil_social"));
  });
});

describe("compartir", () => {
  const hoja = () => ({ compartir: () => <HojaCompartir tipo="entrenamiento" referencia="e1" onCerrar={() => {}} /> });

  it("muestra la vista previa y publica solo al confirmar", async () => {
    mock("vistaPrevia").mockResolvedValue({ tipo: "entrenamiento", datos, publicacionId: null });
    await abrir("/compartir", hoja());
    expect(await screen.findByTestId("vista-previa")).toBeTruthy();
    expect(lib.publicar).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("publicar"));
    await waitFor(() => expect(lib.publicar).toHaveBeenCalledWith("g1", "entrenamiento", "e1"));
  });

  it("si ya está compartido ofrece borrarlo", async () => {
    mock("vistaPrevia").mockResolvedValue({ tipo: "entrenamiento", datos, publicacionId: "p1" });
    await abrir("/compartir", hoja());
    expect(await screen.findByTestId("borrar-publicacion")).toBeTruthy();
    expect(screen.queryByTestId("publicar")).toBeNull();
  });

  it("sin perfil social ofrece activarlo", async () => {
    mock("miPerfilSocial").mockResolvedValue(null);
    await abrir("/compartir", hoja());
    expect(await screen.findByTestId("ir-a-activar")).toBeTruthy();
    expect(lib.vistaPrevia).not.toHaveBeenCalled();
  });
});
