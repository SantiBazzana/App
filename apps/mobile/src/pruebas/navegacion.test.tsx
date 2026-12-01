import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";

// --- Supabase simulado (las variables de jest.mock deben empezar con "mock") ---
type Escucha = (evento: string, sesion: unknown) => void;
const mockEstado: {
  sesion: unknown;
  escuchas: Set<Escucha>;
  membresias: unknown[];
  perfil: Record<string, unknown>;
  updates: Record<string, unknown>[];
} = { sesion: null, escuchas: new Set(), membresias: [], perfil: {}, updates: [] };

jest.mock("@/lib/supabase", () => {
  const consulta = (tabla: string) => {
    let modo: "select" | "update" = "select";
    const q = {
      select: () => q,
      eq: () => q,
      update: (valores: Record<string, unknown>) => {
        modo = "update";
        mockEstado.updates.push(valores);
        return q;
      },
      maybeSingle: () => Promise.resolve({ data: mockEstado.perfil, error: null }),
      then: (ok: (r: unknown) => unknown) =>
        Promise.resolve(
          modo === "update" ? { error: null } : { data: tabla === "membresia" ? mockEstado.membresias : [], error: null },
        ).then(ok),
    };
    return q;
  };
  return {
    supabase: {
      from: (tabla: string) => consulta(tabla),
      auth: {
        getSession: () => Promise.resolve({ data: { session: mockEstado.sesion } }),
        onAuthStateChange: (cb: Escucha) => {
          mockEstado.escuchas.add(cb);
          return { data: { subscription: { unsubscribe: () => mockEstado.escuchas.delete(cb) } } };
        },
        signOut: () => {
          mockEstado.sesion = null;
          mockEstado.escuchas.forEach((cb) => cb("SIGNED_OUT", null));
          return Promise.resolve({ error: null });
        },
        signInWithPassword: () => Promise.resolve({ error: null }),
      },
    },
  };
});

const SESION = { user: { id: "u1", email: "socio.centro@ejemplo.test" } };
const membresia = (gimnasio: { id: string; nombre: string; color: string }, sedes: string[]) => ({
  rol: "socio",
  gimnasio: { id: gimnasio.id, nombre: gimnasio.nombre, nombre_app: null, color_acento: gimnasio.color },
  membresia_sede: sedes.map((s) => ({ baja_en: null, sede: { id: s, nombre: s } })),
});
const NORTE = { id: "norte", nombre: "Cadena Norte", color: "#ff7a3d" };
const SUR = { id: "sur", nombre: "Cadena Sur", color: "#4cc3ff" };

beforeEach(() => {
  mockEstado.sesion = null;
  mockEstado.escuchas.clear();
  mockEstado.membresias = [];
  mockEstado.perfil = { nombre: "Santiago", apellido: "Socio Centro", unidad_peso: "kg", tema: "oscuro", tamano_texto: 1 };
  mockEstado.updates = [];
});

const abrir = async () => {
  await renderRouter("./src/app", { initialUrl: "/" });
};

describe("Requirement: Separación entre parte pública y parte con sesión", () => {
  it("Sin sesión: bienvenida y sin pestañas", async () => {
    await abrir();
    expect(await screen.findByRole("button", { name: "Ingresar" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("Sesión cerrada: vuelve a la bienvenida", async () => {
    mockEstado.sesion = SESION;
    mockEstado.membresias = [membresia(NORTE, ["Centro"])];
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByTestId("cerrar-sesion"));
    expect(await screen.findByRole("button", { name: "Ingresar" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});

describe("Requirement: Cuatro pestañas principales", () => {
  it("Pestañas visibles, con Inicio seleccionada", async () => {
    mockEstado.sesion = SESION;
    await abrir();
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(["Inicio", "Entrenamiento", "Nutrición", "Perfil"]);
    expect(screen.getByRole("tab", { name: "Inicio" }).props.accessibilityState.selected).toBe(true);
  });

  it("Cambio de pestaña", async () => {
    mockEstado.sesion = SESION;
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Nutrición" }));
    expect(await screen.findByText("Configurá tus objetivos")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Nutrición" }).props.accessibilityState.selected).toBe(true);
  });
});

describe("Requirement: Estados vacíos", () => {
  it("Entrenamiento sin rutinas", async () => {
    mockEstado.sesion = SESION;
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Entrenamiento" }));
    expect(await screen.findByText("Todavía no tenés rutinas")).toBeTruthy();
    expect(screen.getByRole("button", { name: "+ Empezar entrenamiento vacío" })).toBeTruthy();
  });

  it("Nutrición sin objetivos", async () => {
    mockEstado.sesion = SESION;
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Nutrición" }));
    expect(await screen.findByRole("button", { name: "Configurar mis objetivos" })).toBeTruthy();
  });
});

describe("Requirement: Preferencias guardadas en el perfil", () => {
  it("Cambio de tema y de unidad: se aplican y se guardan en el perfil", async () => {
    mockEstado.sesion = SESION;
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByRole("radio", { name: "Claro" }));
    await fireEvent.press(screen.getByRole("radio", { name: "lb" }));
    await waitFor(() => expect(mockEstado.updates.at(-1)).toEqual({ unidad_peso: "lb", tema: "claro", tamano_texto: 1 }));
    expect(screen.getByRole("radio", { name: "Claro" }).props.accessibilityState.selected).toBe(true);
  });

  it("Otro dispositivo: toma el tema guardado en el perfil", async () => {
    mockEstado.sesion = SESION;
    mockEstado.perfil = { ...mockEstado.perfil, tema: "claro" };
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Claro" }).props.accessibilityState.selected).toBe(true),
    );
  });
});

describe("Requirement: Cambiar de gimnasio y sedes", () => {
  it("Una sola cadena: sin 'Cambiar de gimnasio' y con sus sedes", async () => {
    mockEstado.sesion = SESION;
    mockEstado.membresias = [membresia(NORTE, ["Centro", "Norte"])];
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    expect(await screen.findByText("Centro")).toBeTruthy();
    expect(screen.getByText("Norte")).toBeTruthy();
    expect(screen.queryByText("Cambiar de gimnasio")).toBeNull();
  });

  it("Cambio entre cadenas", async () => {
    mockEstado.sesion = SESION;
    mockEstado.membresias = [membresia(NORTE, ["Centro"]), membresia(SUR, ["Única"])];
    await abrir();
    expect(await screen.findByText("Cadena Norte")).toBeTruthy();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByTestId("fila-cadena"));
    await fireEvent.press(await screen.findByRole("radio", { name: "Cadena Sur" }));
    await fireEvent.press(await screen.findByRole("tab", { name: "Inicio" }));
    expect(await screen.findByText("Cadena Sur")).toBeTruthy();
  });
});
