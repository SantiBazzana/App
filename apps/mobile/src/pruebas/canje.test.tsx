import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// Pantallas de canje (C-07) con el router real. El servicio de invitaciones y la cámara se
// reemplazan por dobles (el servicio tiene sus propios tests).

type Escucha = (evento: string, sesion: unknown) => void;
const mockEstado: { sesion: unknown; escuchas: Set<Escucha>; membresias: unknown[] } = {
  sesion: null,
  escuchas: new Set(),
  membresias: [],
};
const MEMBRESIA_NORTE = {
  rol: "socio",
  gimnasio: { id: "norte", slug: "cadena-norte", nombre: "Cadena Norte", nombre_app: null, color_acento: "#ff7a3d" },
  membresia_sede: [{ baja_en: null, sede: { id: "c", nombre: "Centro" } }],
};

// C-06: términos y privacidad vigentes aceptados, para que estos tests lleguen a las pestañas.
const mockLegalAlDia = () => {
  const { versionVigente } = jest.requireActual<typeof import("@app/shared")>("@app/shared");
  return (["terminos", "privacidad"] as const).map((tipo) => ({ tipo, version_texto: versionVigente(tipo), otorgado_en: "2026-12-01T12:00:00Z" }));
};

jest.mock("@/lib/supabase", () => {
  const consulta = (tabla: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      is: () => q,
      in: () => q,
      update: () => q,
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
      then: (ok: (r: unknown) => unknown) =>
        Promise.resolve({ data: tabla === "membresia" ? mockEstado.membresias : tabla === "consentimiento" ? mockLegalAlDia() : [], error: null }).then(ok),
    };
    return q;
  };
  return {
    supabase: {
      from: (tabla: string) => consulta(tabla),
      rpc: () => Promise.resolve({ data: "activo", error: null }),
      auth: {
        getSession: () => Promise.resolve({ data: { session: mockEstado.sesion } }),
        onAuthStateChange: (cb: Escucha) => {
          mockEstado.escuchas.add(cb);
          return { data: { subscription: { unsubscribe: () => mockEstado.escuchas.delete(cb) } } };
        },
        signOut: () => Promise.resolve({ error: null }),
        startAutoRefresh: () => Promise.resolve(),
        stopAutoRefresh: () => Promise.resolve(),
      },
    },
  };
});

jest.mock("@/lib/invitaciones", () => ({
  canjearCodigo: jest.fn(),
  guardarCodigoPendiente: jest.fn(async () => {}),
  canjearPendiente: jest.fn(async () => null),
  canjearPorEmail: jest.fn(async () => 0),
  abrirCodigoMostrador: jest.fn(),
  renovarCodigoMostrador: jest.fn(),
  cerrarCodigoMostrador: jest.fn(),
  sedesParaInvitar: jest.fn(async () => []),
  // Función pura: se usa la real.
  puedeInvitar: (roles: readonly string[]) => roles.includes("jefe_admin") || roles.includes("admin_sede"),
}));

const mockCamara = { permiso: { granted: true, canAskAgain: true }, qr: "https://panel.ejemplo.test/invitacion/CNTRA226" };
jest.mock("expo-camera", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    useCameraPermissions: () => [mockCamara.permiso, jest.fn()],
    CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: (r: { data: string }) => void }) => (
      <Pressable testID="camara" onPress={() => onBarcodeScanned({ data: mockCamara.qr })}>
        <Text>cámara</Text>
      </Pressable>
    ),
  };
});

// eslint-disable-next-line import/first
import * as invitaciones from "@/lib/invitaciones";
const mockInv = jest.mocked(invitaciones);

beforeAll(precargarApp, TIEMPO_PRECARGA_MS);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockEstado.sesion = null;
  mockEstado.escuchas.clear();
  mockEstado.membresias = [];
  mockCamara.permiso = { granted: true, canAskAgain: true };
  mockInv.canjearPendiente.mockResolvedValue(null);
  mockInv.canjearPorEmail.mockResolvedValue(0);
});

const abrir = async (url: string) => {
  await renderRouter("./src/app", { initialUrl: url });
};
const conSesionSinMembresia = () => {
  mockEstado.sesion = { user: { id: "u1", email: "valentina@ejemplo.test" } };
};

describe("Requirement: Escaneo del QR", () => {
  it("Botón de escanear: desde la bienvenida, el campo del código con el botón de QR al lado", async () => {
    await abrir("/");
    await fireEvent.press(await screen.findByRole("button", { name: "Tengo un código de invitación" }));
    expect(await screen.findByLabelText("Código de invitación")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Escanear el QR" })).toBeTruthy();
  });

  it("QR con enlace: toma el código y lo canjea", async () => {
    conSesionSinMembresia();
    mockInv.canjearCodigo.mockResolvedValue({ ok: false, error: "INVITACION_VENCIDA" });
    await abrir("/canjear");
    await fireEvent.press(await screen.findByRole("button", { name: "Escanear el QR" }));
    await fireEvent.press(await screen.findByTestId("camara"));
    expect(mockInv.canjearCodigo).toHaveBeenCalledWith("CNTRA226");
  });

  it("Sin permiso de cámara: explica y deja escribir el código", async () => {
    conSesionSinMembresia();
    mockCamara.permiso = { granted: false, canAskAgain: false };
    await abrir("/canjear");
    await fireEvent.press(await screen.findByRole("button", { name: "Escanear el QR" }));
    expect(await screen.findByText("No podemos usar la cámara")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Escribir el código" }));
    expect(await screen.findByLabelText("Código de invitación")).toBeTruthy();
  });
});

describe("Requirement: Código antes de tener cuenta", () => {
  it("Código desde la bienvenida: se guarda y lleva al registro con el aviso", async () => {
    await abrir("/codigo");
    await fireEvent.changeText(await screen.findByLabelText("Código de invitación"), "cntra226");
    await fireEvent.press(screen.getByRole("button", { name: "Unirme" }));
    expect(mockInv.guardarCodigoPendiente).toHaveBeenCalledWith("CNTRA226");
    expect(await screen.findByTestId("aviso-codigo-guardado")).toBeTruthy();
    expect(screen.getByText("Creá tu cuenta")).toBeTruthy();
  });

  it("un código mal escrito no se guarda", async () => {
    await abrir("/codigo");
    await fireEvent.changeText(await screen.findByLabelText("Código de invitación"), "ABC");
    await fireEvent.press(screen.getByRole("button", { name: "Unirme" }));
    expect(await screen.findByText("No encontramos ese código. Revisalo e intentá de nuevo.")).toBeTruthy();
    expect(mockInv.guardarCodigoPendiente).not.toHaveBeenCalled();
  });

  it("si el código guardado falló al iniciar sesión, \"Todavía no sos parte\" dice por qué", async () => {
    conSesionSinMembresia();
    mockInv.canjearPendiente.mockResolvedValue({ ok: false, error: "INVITACION_VENCIDA" });
    await abrir("/");
    expect(await screen.findByText("Este código venció. Pedile uno nuevo a tu gimnasio.")).toBeTruthy();
  });
});

describe("Requirement: Canje de un código válido", () => {
  it("Pasa a las pestañas: desde \"Todavía no sos parte\"", async () => {
    conSesionSinMembresia();
    mockInv.canjearCodigo.mockImplementation(async () => {
      mockEstado.membresias = [MEMBRESIA_NORTE];
      return { ok: true, yaEraMiembro: false };
    });
    await abrir("/");
    await fireEvent.press(await screen.findByRole("button", { name: "Tengo un código de invitación" }));
    await fireEvent.changeText(await screen.findByLabelText("Código de invitación"), "CNTRA226");
    await fireEvent.press(screen.getByRole("button", { name: "Unirme" }));
    expect(mockInv.canjearCodigo).toHaveBeenCalledWith("CNTRA226");
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
  });
});

describe("Requirement: Código de mostrador temporal", () => {
  const admin = (roles: string[]) => {
    mockEstado.sesion = { user: { id: "u-admin", email: "admin.centro1@ejemplo.test" } };
    mockEstado.membresias = roles.map((rol) => ({ ...MEMBRESIA_NORTE, rol }));
  };

  it("Generar el código: la admin ve el QR y el código, y al cerrar se anula", async () => {
    admin(["admin_sede"]);
    jest.mocked(invitaciones.sedesParaInvitar).mockResolvedValue([{ id: "c", nombre: "Centro" }]);
    mockInv.abrirCodigoMostrador.mockResolvedValue({ id: "inv-1", codigo: "MSTRDR26" });
    await abrir("/");
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByTestId("generar-codigo"));
    expect(mockInv.abrirCodigoMostrador).toHaveBeenCalledWith("c");
    expect(await screen.findByText("MSTR DR26")).toBeTruthy();
    expect(screen.getByTestId("qr-mostrador")).toBeTruthy();
    expect(screen.getByText("Activo · usos ilimitados")).toBeTruthy();
    await fireEvent.press(screen.getAllByRole("button", { name: "Cerrar código" }).at(-1)!);
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
    expect(mockInv.cerrarCodigoMostrador).toHaveBeenCalledWith("inv-1");
  });

  it("Admin con varias sedes: primero elige la sede", async () => {
    admin(["jefe_admin"]);
    jest.mocked(invitaciones.sedesParaInvitar).mockResolvedValue([
      { id: "c", nombre: "Centro" },
      { id: "n", nombre: "Norte" },
    ]);
    mockInv.abrirCodigoMostrador.mockResolvedValue({ id: "inv-2", codigo: "NRTEMS26" });
    await abrir("/");
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByTestId("generar-codigo"));
    expect(await screen.findByText("¿Para qué sede es el código?")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Norte" }));
    expect(mockInv.abrirCodigoMostrador).toHaveBeenCalledWith("n");
  });

  it("Entrenador: no ve la opción", async () => {
    admin(["entrenador"]);
    await abrir("/");
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    expect(await screen.findByText("Preferencias")).toBeTruthy();
    expect(screen.queryByTestId("generar-codigo")).toBeNull();
  });
});

describe("Requirement: Códigos rechazados con motivo claro", () => {
  it.each([
    ["INVITACION_VENCIDA", "Este código venció. Pedile uno nuevo a tu gimnasio."],
    ["INVITACION_AGOTADA", "Este código ya no tiene lugares disponibles. Pedile uno nuevo a tu gimnasio."],
    ["INVITACION_INEXISTENTE", "No encontramos ese código. Revisalo e intentá de nuevo."],
  ] as const)("%s", async (error, texto) => {
    conSesionSinMembresia();
    mockInv.canjearCodigo.mockResolvedValue({ ok: false, error });
    await abrir("/canjear");
    await fireEvent.changeText(await screen.findByLabelText("Código de invitación"), "VENCDA26");
    await fireEvent.press(screen.getByRole("button", { name: "Unirme" }));
    expect(await screen.findByText(texto)).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});
