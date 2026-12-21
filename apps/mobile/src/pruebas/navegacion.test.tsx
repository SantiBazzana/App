import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// Los tests usan el cliente de desarrollo por defecto: app de "Cadena Norte (dev)" (slug cadena-norte).

// --- Supabase simulado (las variables de jest.mock deben empezar con "mock") ---
type Escucha = (evento: string, sesion: unknown) => void;
const mockEstado: {
  sesion: unknown;
  escuchas: Set<Escucha>;
  servicio: "activo" | "suspendido" | "baja" | "borrada";
  membresias: unknown[];
  perfil: Record<string, unknown>;
  updates: Record<string, unknown>[];
  /** Reemplaza la carga de la sesión guardada (falla, demora). */
  getSession: (() => Promise<unknown>) | null;
} = { sesion: null, escuchas: new Set(), servicio: "activo", membresias: [], perfil: {}, updates: [], getSession: null };

// C-06: términos, privacidad y registro nutricional vigentes: estos tests son de pestañas, no de consentimientos.
const mockLegalAlDia = () => {
  const { versionVigente } = jest.requireActual<typeof import("@app/shared")>("@app/shared");
  return (["terminos", "privacidad", "registro_nutricional"] as const).map((tipo) => ({ tipo, version_texto: versionVigente(tipo), otorgado_en: "2026-12-01T12:00:00Z" }));
};

jest.mock("@/lib/supabase", () => {
  const consulta = (tabla: string) => {
    let modo: "select" | "update" = "select";
    const q = {
      select: () => q,
      order: () => q,
      eq: () => q,
      is: () => q,
      update: (valores: Record<string, unknown>) => {
        modo = "update";
        mockEstado.updates.push(valores);
        return q;
      },
      maybeSingle: () => Promise.resolve({ data: mockEstado.perfil, error: null }),
      then: (ok: (r: unknown) => unknown) =>
        Promise.resolve(
          modo === "update" ? { error: null } : { data: tabla === "membresia" ? mockEstado.membresias : tabla === "consentimiento" ? mockLegalAlDia() : [], error: null },
        ).then(ok),
    };
    return q;
  };
  return {
    supabase: {
      from: (tabla: string) => consulta(tabla),
      rpc: (funcion: string) =>
        Promise.resolve({
          data: funcion === "estado_servicio" ? mockEstado.servicio : funcion === "fin_de_servicio" ? "2027-01-15" : null,
          error: null,
        }),
      auth: {
        getSession: () => (mockEstado.getSession ? mockEstado.getSession() : Promise.resolve({ data: { session: mockEstado.sesion } })),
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
        startAutoRefresh: jest.fn(() => Promise.resolve()),
        stopAutoRefresh: jest.fn(() => Promise.resolve()),
      },
    },
  };
});

const SESION = { user: { id: "u1", email: "socio.centro@ejemplo.test" } };
// La consulta real filtra por la cadena de la app; el mock devuelve lo que se cargue acá.
const membresiaNorte = (sedes: string[]) => ({
  rol: "socio",
  gimnasio: { id: "norte", slug: "cadena-norte", nombre: "Cadena Norte", nombre_app: null, color_acento: "#ff7a3d" },
  membresia_sede: sedes.map((s) => ({ baja_en: null, sede: { id: s, nombre: s } })),
});
const socioDeNorte = (sedes: string[] = ["Centro"]) => {
  mockEstado.sesion = SESION;
  mockEstado.membresias = [membresiaNorte(sedes)];
};

beforeAll(precargarApp, TIEMPO_PRECARGA_MS);

beforeEach(async () => {
  await AsyncStorage.clear();
  mockEstado.sesion = null;
  mockEstado.escuchas.clear();
  mockEstado.servicio = "activo";
  mockEstado.membresias = [];
  mockEstado.perfil = { nombre: "Santiago", apellido: "Socio Centro", unidad_peso: "kg", tema: "oscuro", tamano_texto: 1 };
  mockEstado.updates = [];
  mockEstado.getSession = null;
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
    socioDeNorte();
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByTestId("cerrar-sesion"));
    expect(await screen.findByRole("button", { name: "Ingresar" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});

describe("Requirement: Sesión que se renueva y vence", () => {
  it("Sesión revocada: la app vuelve a la bienvenida", async () => {
    socioDeNorte();
    await abrir();
    expect(await screen.findAllByRole("tab")).toHaveLength(5);
    // La renovación falla del lado del servidor: Supabase emite SIGNED_OUT sin sesión.
    await act(async () => {
      mockEstado.sesion = null;
      mockEstado.escuchas.forEach((cb) => cb("SIGNED_OUT", null));
    });
    expect(await screen.findByRole("button", { name: "Ingresar" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });
});

describe("Requirement: Arranque sin respuesta del servidor", () => {
  it("Si la carga de la sesión falla, avisa y permite reintentar", async () => {
    mockEstado.getSession = () => Promise.reject(new TypeError("Network request failed"));
    await abrir();
    expect(await screen.findByText("No pudimos conectar con el servidor")).toBeTruthy();
    mockEstado.getSession = null;
    await fireEvent.press(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("button", { name: "Ingresar" })).toBeTruthy();
  });
});

describe("Requirement: Cuatro pestañas principales (hoy cinco, C-56)", () => {
  it("Pestañas visibles, con Inicio seleccionada", async () => {
    socioDeNorte();
    await abrir();
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.props.accessibilityLabel)).toEqual(["Inicio", "Entrenamiento", "Nutrición", "Social", "Perfil"]);
    // C-56: la etiqueta visible de Entrenamiento es corta para que entre en cinco columnas.
    expect(screen.getByText("Entrenar")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Inicio" }).props.accessibilityState.selected).toBe(true);
  });

  it("Social es una pestaña y Perfil ya no tiene la fila Social", async () => {
    socioDeNorte();
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await screen.findByTestId("cerrar-sesion");
    expect(screen.queryByTestId("ir-social")).toBeNull();
    await fireEvent.press(screen.getByRole("tab", { name: "Social" }));
    expect(await screen.findByTestId("pantalla-social")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Social" }).props.accessibilityState.selected).toBe(true);
  });

  it("Cambio de pestaña", async () => {
    socioDeNorte();
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Nutrición" }));
    expect(await screen.findByText("Configurá tus objetivos")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Nutrición" }).props.accessibilityState.selected).toBe(true);
  });
});

describe("Requirement: Estados vacíos", () => {
  it("Entrenamiento sin rutinas", async () => {
    socioDeNorte();
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Entrenamiento" }));
    expect(await screen.findByText("Todavía no tenés rutinas")).toBeTruthy();
    expect(screen.getByRole("button", { name: "+ Empezar entrenamiento vacío" })).toBeTruthy();
  });

  it("Nutrición sin objetivos", async () => {
    socioDeNorte();
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Nutrición" }));
    expect(await screen.findByRole("button", { name: "Configurar mis objetivos" })).toBeTruthy();
  });
});

describe("Requirement: Preferencias guardadas en el perfil (de la cadena)", () => {
  it("Cambio de tema y de unidad: se aplican y se guardan en el perfil", async () => {
    socioDeNorte();
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByRole("radio", { name: "Claro" }));
    await fireEvent.press(screen.getByRole("radio", { name: "lb" }));
    await waitFor(() => expect(mockEstado.updates.at(-1)).toEqual({ unidad_peso: "lb", tema: "claro", tamano_texto: 1 }));
    expect(screen.getByRole("radio", { name: "Claro" }).props.accessibilityState.selected).toBe(true);
  });

  it("Otro dispositivo: toma el tema guardado en el perfil", async () => {
    socioDeNorte();
    mockEstado.perfil = { ...mockEstado.perfil, tema: "claro" };
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Claro" }).props.accessibilityState.selected).toBe(true),
    );
  });
});

describe("Requirement: Sedes habituales en el perfil", () => {
  it("Socio con dos sedes, sin 'Cambiar de gimnasio'", async () => {
    socioDeNorte(["Centro", "Norte"]);
    await abrir();
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    expect(await screen.findByText("Centro")).toBeTruthy();
    expect(screen.getByText("Norte")).toBeTruthy();
    expect(screen.queryByText("Cambiar de gimnasio")).toBeNull();
  });
});

describe("Requirement: Marca de la cadena desde la bienvenida", () => {
  it("Bienvenida con la marca de la app", async () => {
    await abrir();
    expect(await screen.findByText("Cadena Norte (dev)")).toBeTruthy();
  });
});

describe("Requirement: Acceso solo para personas de la cadena", () => {
  it("Persona de otra cadena: no ve pestañas y puede cerrar sesión", async () => {
    mockEstado.sesion = SESION;
    mockEstado.membresias = [];
    await abrir();
    expect(await screen.findByText("Todavía no sos parte de Cadena Norte (dev)")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Cerrar sesión" }));
    expect(await screen.findByRole("button", { name: "Ingresar" })).toBeTruthy();
  });
});

describe("Requirement: Servicio dado de baja", () => {
  it("Cadena borrada, sin sesión: servicio finalizado y sin ingreso", async () => {
    mockEstado.servicio = "borrada";
    await abrir();
    expect(await screen.findByText("Este servicio finalizó")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ingresar" })).toBeNull();
  });

  it("Cadena borrada, con sesión: servicio finalizado y sin pestañas", async () => {
    socioDeNorte();
    mockEstado.servicio = "borrada";
    await abrir();
    expect(await screen.findByText("Este servicio finalizó")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
  });

  it("Cadena de baja: pestañas en solo lectura, con la fecha y el acceso a exportar", async () => {
    socioDeNorte();
    mockEstado.servicio = "baja";
    await abrir();
    expect(await screen.findByText("Cadena Norte deja de usar la app el 15 de enero")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Exportar mis datos" })).toBeTruthy();
    expect(screen.queryByText("Servicio suspendido")).toBeNull();
  });
});

describe("Requirement: Servicio suspendido", () => {
  it("Cadena suspendida: aviso y pestañas visibles", async () => {
    socioDeNorte();
    mockEstado.servicio = "suspendido";
    await abrir();
    expect(await screen.findByText("Servicio suspendido")).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(5);
  });
});
