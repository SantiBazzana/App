import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// Pantallas de acceso (C-05) con el router real. El servicio de autenticación se reemplaza por
// dobles (tiene sus propios tests); cuando "inicia sesión", el doble emite SIGNED_IN como Supabase.

type Escucha = (evento: string, sesion: unknown) => void;
const mockEstado: { sesion: unknown; escuchas: Set<Escucha>; membresias: unknown[] } = {
  sesion: null,
  escuchas: new Set(),
  membresias: [],
};
const SESION = { user: { id: "u1", email: "dolores@ejemplo.test" } };
const mockIniciarSesion = () => {
  mockEstado.sesion = SESION;
  mockEstado.escuchas.forEach((cb) => cb("SIGNED_IN", SESION));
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

jest.mock("@/lib/autenticacion", () => ({
  ingresar: jest.fn(),
  registrarse: jest.fn(),
  verificarCodigo: jest.fn(),
  reenviarCodigo: jest.fn(),
  pedirRecuperacion: jest.fn(),
  cambiarContrasenaConCodigo: jest.fn(),
  ingresarConApple: jest.fn(),
  ingresarConGoogle: jest.fn(),
}));
// eslint-disable-next-line import/first
import * as auth from "@/lib/autenticacion";
const mockAuth = jest.mocked(auth);

beforeAll(precargarApp, TIEMPO_PRECARGA_MS);

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockEstado.sesion = null;
  mockEstado.escuchas.clear();
  mockEstado.membresias = [
    {
      rol: "socio",
      gimnasio: { id: "norte", slug: "cadena-norte", nombre: "Cadena Norte", nombre_app: null, color_acento: "#ff7a3d" },
      membresia_sede: [],
    },
  ];
});

const abrir = async (url = "/") => {
  await renderRouter("./src/app", { initialUrl: url });
};

describe("Requirement: Inicio de sesión con email y contraseña", () => {
  it("desde la bienvenida se llega al ingreso, sin botones sociales en el cliente de desarrollo", async () => {
    await abrir();
    await fireEvent.press(await screen.findByRole("button", { name: "Ingresar" }));
    expect(await screen.findByText("Ingresá a tu cuenta")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Continuar con Google" })).toBeNull();
  });

  it("Datos correctos: entra a las pestañas", async () => {
    mockAuth.ingresar.mockImplementation(async () => {
      mockIniciarSesion();
      return { ok: true };
    });
    await abrir("/ingresar");
    await fireEvent.changeText(await screen.findByLabelText("Email"), "dolores@ejemplo.test");
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "Entrena2026");
    await fireEvent.press(screen.getByRole("button", { name: "Ingresar" }));
    expect(mockAuth.ingresar).toHaveBeenCalledWith("dolores@ejemplo.test", "Entrena2026");
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
  });

  it("Contraseña incorrecta y email inexistente: el mismo mensaje", async () => {
    mockAuth.ingresar.mockResolvedValue({ ok: false, error: "credenciales" });
    await abrir("/ingresar");
    await fireEvent.changeText(await screen.findByLabelText("Email"), "no.existe@ejemplo.test");
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "Mala1234");
    await fireEvent.press(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByText("El email o la contraseña no son correctos.")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});

describe("Requirement: Verificación del email con un código", () => {
  it("Ingreso sin verificar: pide el código", async () => {
    mockAuth.ingresar.mockResolvedValue({ ok: true, siguiente: "codigo" });
    await abrir("/ingresar");
    await fireEvent.changeText(await screen.findByLabelText("Email"), "dolores@ejemplo.test");
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "Entrena2026");
    await fireEvent.press(screen.getByRole("button", { name: "Ingresar" }));
    expect(await screen.findByText("Revisá tu email")).toBeTruthy();
    expect(screen.getByText(/dolores@ejemplo\.test/)).toBeTruthy();
  });

  it("Código correcto: inicia sesión y entra", async () => {
    mockAuth.verificarCodigo.mockImplementation(async () => {
      mockIniciarSesion();
      return { ok: true };
    });
    await abrir("/verificar?email=dolores%40ejemplo.test");
    await fireEvent.changeText(await screen.findByLabelText("Código de 6 dígitos"), "482913");
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar" }));
    expect(mockAuth.verificarCodigo).toHaveBeenCalledWith("dolores@ejemplo.test", "482913");
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
  });

  it("Código incorrecto: avisa y deja pedir otro", async () => {
    mockAuth.verificarCodigo.mockResolvedValue({ ok: false, error: "codigo" });
    await abrir("/verificar?email=dolores%40ejemplo.test");
    await fireEvent.changeText(await screen.findByLabelText("Código de 6 dígitos"), "000000");
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar" }));
    expect(await screen.findByText("El código no es válido o venció. Pedí uno nuevo.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mandarme otro código" })).toBeTruthy();
  });
});

describe("Requirement: Registro con email y contraseña", () => {
  const completar = async (contrasena: string, fecha = "15011996") => {
    await fireEvent.changeText(await screen.findByLabelText("Nombre"), "Dolores");
    await fireEvent.changeText(screen.getByLabelText("Apellido"), "Socia");
    await fireEvent.changeText(screen.getByLabelText("Fecha de nacimiento"), fecha);
    await fireEvent.press(screen.getByRole("radio", { name: "Femenino" }));
    await fireEvent.changeText(screen.getByLabelText("Email"), "Dolores@Ejemplo.test");
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), contrasena);
    await fireEvent.press(screen.getByRole("button", { name: "Crear cuenta" }));
  };

  it("Registro válido: manda la fecha en ISO y el email normalizado, y pide el código", async () => {
    mockAuth.registrarse.mockResolvedValue({ ok: true, siguiente: "codigo" });
    await abrir("/registro");
    await completar("Entrena2026");
    expect(mockAuth.registrarse).toHaveBeenCalledWith({
      nombre: "Dolores",
      apellido: "Socia",
      fechaNacimiento: "1996-01-15",
      sexo: "femenino",
      email: "dolores@ejemplo.test",
      contrasena: "Entrena2026",
    });
    expect(await screen.findByText("Revisá tu email")).toBeTruthy();
  });

  it("Contraseña débil: no crea la cuenta", async () => {
    await abrir("/registro");
    await completar("abcdefgh");
    expect(await screen.findByText("La contraseña necesita 8 o más caracteres, con letras y números.")).toBeTruthy();
    expect(mockAuth.registrarse).not.toHaveBeenCalled();
  });

  it("Fecha de nacimiento inválida: no crea la cuenta", async () => {
    await abrir("/registro");
    await completar("Entrena2026", "01012999");
    expect(await screen.findByText("Revisá la fecha: no puede ser futura ni anterior a 1900.")).toBeTruthy();
    expect(mockAuth.registrarse).not.toHaveBeenCalled();
  });
});

describe("Requirement: Recuperación de la contraseña", () => {
  it("Recuperación completa: aviso que no revela la cuenta, código y contraseña nueva", async () => {
    mockAuth.pedirRecuperacion.mockResolvedValue({ ok: true });
    mockAuth.cambiarContrasenaConCodigo.mockImplementation(async () => {
      mockIniciarSesion();
      return { ok: true };
    });
    await abrir("/recuperar");
    await fireEvent.changeText(await screen.findByLabelText("Email"), "dolores@ejemplo.test");
    await fireEvent.press(screen.getByRole("button", { name: "Mandarme un código" }));
    expect(await screen.findByText("Si el email está registrado, te mandamos un código.")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Código de 6 dígitos"), "917305");
    await fireEvent.changeText(screen.getByLabelText("Contraseña nueva"), "Nueva2026x");
    await fireEvent.press(screen.getByRole("button", { name: "Cambiar contraseña" }));
    expect(mockAuth.cambiarContrasenaConCodigo).toHaveBeenCalledWith("dolores@ejemplo.test", "917305", "Nueva2026x");
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
  });

  it("Contraseña nueva débil: no se envía", async () => {
    mockAuth.pedirRecuperacion.mockResolvedValue({ ok: true });
    await abrir("/recuperar");
    await fireEvent.changeText(await screen.findByLabelText("Email"), "dolores@ejemplo.test");
    await fireEvent.press(screen.getByRole("button", { name: "Mandarme un código" }));
    await fireEvent.changeText(await screen.findByLabelText("Código de 6 dígitos"), "917305");
    await fireEvent.changeText(screen.getByLabelText("Contraseña nueva"), "corta");
    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Cambiar contraseña" }));
    });
    await waitFor(() => expect(screen.getByText("La contraseña necesita 8 o más caracteres, con letras y números.")).toBeTruthy());
    expect(mockAuth.cambiarContrasenaConCodigo).not.toHaveBeenCalled();
  });
});
