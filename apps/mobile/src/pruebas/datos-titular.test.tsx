import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Bienvenida from "@/app/(auth)/bienvenida";
import BorrarCuenta from "@/app/borrar-cuenta";
import ExportarDatos from "@/app/exportar-datos";
import Privacidad from "@/app/privacidad";
import { borrarDatosLocales } from "@/offline/borrar-datos-locales";

// Exportar mis datos y borrar mi cuenta (C-25) con el router real: un test por escenario de la spec
// datos-del-titular que toca la app. Las Edge Functions se reemplazan por dobles; sus reglas se
// prueban contra la Supabase local en supabase/functions/_tests.

const NORTE = "b0000000-0000-4000-8000-000000000001";
const mockDatos: {
  red: boolean;
  roles: string[];
  pendientes: number;
  respuestas: Record<string, { data: unknown; error: unknown }>;
  invocadas: { funcion: string; cuerpo: unknown }[];
  ingresos: { email: string; password: string }[];
  cerrarSesion: jest.Mock;
} = { red: true, roles: ["socio"], pendientes: 0, respuestas: {}, invocadas: [], ingresos: [], cerrarSesion: jest.fn() };

const SESION = {
  user: { id: "yo", email: "lucia.prueba@ejemplo.test", app_metadata: { provider: "email" } },
  access_token: "a",
  refresh_token: "r",
};

jest.mock("@/lib/supabase", () => ({
  supabase: {
    functions: {
      invoke: async (funcion: string, { body }: { body: unknown }) => {
        mockDatos.invocadas.push({ funcion, cuerpo: body });
        return mockDatos.respuestas[funcion] ?? { data: null, error: { name: "FunctionsFetchError" } };
      },
    },
    auth: {
      getSession: async () => ({ data: { session: SESION } }),
      signInWithPassword: async (datos: { email: string; password: string }) => {
        mockDatos.ingresos.push(datos);
        return { error: null };
      },
      setSession: async () => ({ error: null }),
    },
  },
}));
jest.mock("@/offline/red", () => ({
  hayRed: async () => mockDatos.red,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/offline/borrar-datos-locales", () => ({ borrarDatosLocales: jest.fn(async () => {}) }));
jest.mock("@/estado/offline", () => ({
  CLAVE_OFFLINE: "offline",
  useOffline: () => ({ ctx: { usuarioId: "yo", gimnasioId: NORTE, base: "base-local" }, archivos: "archivos" }),
  useEstadoSincronizacion: () => ({ data: { pendientes: mockDatos.pendientes, rechazados: 0 } }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({
    nombre: "Cadena Norte",
    colorAcento: "#ff7a3d",
    servicio: "activo",
    membresia: "si",
    cadena: { id: NORTE, nombre: "Cadena Norte", colorAcento: null, roles: mockDatos.roles, sedes: [], moduloMaquinas: false },
    recargar: () => {},
    avisoCanje: null,
  }),
}));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: SESION, cargando: false, cerrarSesion: mockDatos.cerrarSesion }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: "kg", tema: "oscuro", escala: 1, entrenosVisibles: false },
    perfil: { nombre: "Lucía", apellido: null },
    cambiar: () => {},
  }),
}));
jest.mock("@/estado/consentimientos", () => ({
  useConsentimientos: () => ({
    legal: "al-dia",
    vigentes: [],
    nutricionBloqueada: false,
    vigente: () => undefined,
    otorgar: async () => ({ ok: true }),
    retirar: async () => ({ ok: true }),
  }),
}));

function Layout() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={cliente}>
      <Slot />
    </QueryClientProvider>
  );
}

const abrir = (url: string) =>
  renderRouter(
    {
      _layout: Layout,
      privacidad: Privacidad,
      "exportar-datos": ExportarDatos,
      "borrar-cuenta": BorrarCuenta,
      "(auth)/bienvenida": Bienvenida,
    },
    { initialUrl: url },
  );

const errorDelServidor = (codigo: string) => ({
  data: null,
  error: { name: "FunctionsHttpError", context: { json: async () => ({ error: { codigo } }) } },
});

const boton = (nombre: string) => screen.getByRole("button", { name: nombre });
const deshabilitado = (nombre: string) => boton(nombre).props.accessibilityState?.disabled === true;

beforeEach(() => {
  jest.clearAllMocks();
  mockDatos.red = true;
  mockDatos.roles = ["socio"];
  mockDatos.pendientes = 0;
  mockDatos.respuestas = {};
  mockDatos.invocadas = [];
  mockDatos.ingresos = [];
});

describe("Requirement: Exportar mis datos de la cadena", () => {
  it("Privacidad muestra \"Tus datos\" con exportar y borrar", async () => {
    await abrir("/privacidad");
    expect(await screen.findByText("Tus datos")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("ir-exportar"));
    expect(await screen.findByText("Qué incluye")).toBeTruthy();
  });

  it("Exportación completa: pide el archivo de esta cadena y muestra el enlace", async () => {
    mockDatos.respuestas["exportar-mis-datos"] = {
      data: {
        url: "http://127.0.0.1:54321/storage/v1/object/sign/exportaciones/a.json?token=x",
        venceEn: "2026-12-08T12:15:00.000Z",
        nombreArchivo: "mis-datos-2026-12-08.json",
      },
      error: null,
    };
    await abrir("/exportar-datos");
    await fireEvent.press(await screen.findByRole("button", { name: "Preparar el archivo" }));
    expect(await screen.findByText("Tu archivo está listo")).toBeTruthy();
    expect(screen.getByText("mis-datos-2026-12-08.json")).toBeTruthy();
    expect(screen.getByTestId("aviso-vencimiento")).toBeTruthy();
    expect(mockDatos.invocadas).toEqual([{ funcion: "exportar-mis-datos", cuerpo: { gimnasioId: NORTE } }]);
  });

  it("Enlace vencido o límite: explica el error y deja volver a pedir", async () => {
    mockDatos.respuestas["exportar-mis-datos"] = errorDelServidor("DEMASIADOS_PEDIDOS");
    await abrir("/exportar-datos");
    await fireEvent.press(await screen.findByRole("button", { name: "Preparar el archivo" }));
    expect(await screen.findByText(/hace menos de 5 minutos/)).toBeTruthy();
    expect(deshabilitado("Preparar el archivo")).toBe(false);
  });
});

describe("Requirement: Datos sin sincronizar al exportar", () => {
  it("Entrenamiento pendiente: avisa que no va a estar en el archivo", async () => {
    mockDatos.pendientes = 1;
    await abrir("/exportar-datos");
    expect(await screen.findByText("1 entrenamiento sin sincronizar")).toBeTruthy();
    expect(boton("Preparar igual")).toBeTruthy();
  });
});

describe("Requirement: Borrar mi cuenta en la cadena", () => {
  it("Antes de borrar: qué se borra, que no se puede deshacer y exportar primero", async () => {
    await abrir("/borrar-cuenta");
    expect(await screen.findByText("Se borra todo lo tuyo en Cadena Norte")).toBeTruthy();
    expect(screen.getByText("No se puede deshacer")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("exportar-primero"));
    expect(await screen.findByText("Qué incluye")).toBeTruthy();
  });
});

describe("Requirement: Confirmación fuerte para borrar", () => {
  const hastaConfirmar = async () => {
    await abrir("/borrar-cuenta");
    await fireEvent.press(await screen.findByRole("button", { name: "Continuar" }));
    expect(await screen.findByText("Ingresá de nuevo")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Contraseña"), "Desarrollo123!");
    await fireEvent.press(boton("Continuar"));
    expect(await screen.findByText("Escribí BORRAR para confirmar")).toBeTruthy();
  };

  it("Reingreso con su email y botón habilitado solo con BORRAR exacto", async () => {
    await hastaConfirmar();
    expect(mockDatos.ingresos).toEqual([{ email: "lucia.prueba@ejemplo.test", password: "Desarrollo123!" }]);
    expect(deshabilitado("Borrar mi cuenta")).toBe(true);
    await fireEvent.changeText(screen.getByTestId("campo-confirmacion"), "borrar");
    expect(deshabilitado("Borrar mi cuenta")).toBe(true);
    await fireEvent.changeText(screen.getByTestId("campo-confirmacion"), "BORRAR");
    expect(deshabilitado("Borrar mi cuenta")).toBe(false);
  });

  it("Ingreso viejo: si el servidor lo rechaza, vuelve a pedir el reingreso", async () => {
    mockDatos.respuestas["borrar-mi-cuenta"] = errorDelServidor("REINGRESO_NECESARIO");
    await hastaConfirmar();
    await fireEvent.changeText(screen.getByTestId("campo-confirmacion"), "BORRAR");
    await fireEvent.press(boton("Borrar mi cuenta"));
    expect(await screen.findByText(/Pasaron más de 10 minutos/)).toBeTruthy();
    expect(screen.getByText("Ingresá de nuevo")).toBeTruthy();
    expect(borrarDatosLocales).not.toHaveBeenCalled();
    expect(mockDatos.cerrarSesion).not.toHaveBeenCalled();
  });
});

describe("Requirement: Personal de la cadena", () => {
  it("Entrenadora: ve que primero le tienen que quitar el rol y no se borra nada", async () => {
    mockDatos.roles = ["socio", "entrenador"];
    await abrir("/borrar-cuenta");
    await fireEvent.press(await screen.findByRole("button", { name: "Continuar" }));
    expect(await screen.findByText("Primero te tienen que quitar el rol")).toBeTruthy();
    expect(screen.getByTestId("texto-personal")).toHaveTextContent(/rol de entrenador en Cadena Norte/);
    expect(mockDatos.invocadas).toEqual([]);
  });
});

describe("Requirement: Después del borrado", () => {
  it("Teléfono limpio: borra lo local, cierra la sesión y la bienvenida confirma", async () => {
    mockDatos.respuestas["borrar-mi-cuenta"] = { data: { ok: true, usuarioBorrado: true }, error: null };
    await abrir("/borrar-cuenta");
    await fireEvent.press(await screen.findByRole("button", { name: "Continuar" }));
    await fireEvent.changeText(await screen.findByLabelText("Contraseña"), "Desarrollo123!");
    await fireEvent.press(boton("Continuar"));
    await fireEvent.changeText(await screen.findByTestId("campo-confirmacion"), "BORRAR");
    await fireEvent.press(boton("Borrar mi cuenta"));

    await waitFor(() => expect(mockDatos.cerrarSesion).toHaveBeenCalled());
    expect(mockDatos.invocadas).toEqual([
      { funcion: "borrar-mi-cuenta", cuerpo: { gimnasioId: NORTE, confirmacion: "BORRAR" } },
    ]);
    expect(borrarDatosLocales).toHaveBeenCalledWith("base-local", "archivos", "yo", NORTE);

    // Las guardas de la app llevan a la bienvenida al cerrar la sesión; acá se abre a mano.
    await screen.unmount();
    await abrir("/bienvenida");
    expect(await screen.findByText("Tu cuenta se borró")).toBeTruthy();
    expect(screen.getByText(/Borramos tus datos de Cadena Norte y de este teléfono/)).toBeTruthy();
  });
});

describe("Requirement: Sin conexión", () => {
  it("Sin internet: avisa y no deja seguir ni exportar", async () => {
    mockDatos.red = false;
    await abrir("/borrar-cuenta");
    expect(await screen.findByTestId("aviso-sin-conexion")).toBeTruthy();
    await waitFor(() => expect(deshabilitado("Continuar")).toBe(true));
    await screen.unmount();
    await abrir("/exportar-datos");
    expect(await screen.findByTestId("aviso-sin-conexion")).toBeTruthy();
    expect(deshabilitado("Preparar el archivo")).toBe(true);
    expect(mockDatos.invocadas).toEqual([]);
  });
});
