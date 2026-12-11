import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Inicio from "@/app/(tabs)/inicio";
import Perfil from "@/app/(tabs)/perfil";
import Comentarios from "@/app/comentarios";

// Comentarios del entrenador en la app (C-40, spec comentarios-en-la-app) con el router real.
// Las RPC se reemplazan por dobles; sus reglas se prueban con pgTAP (515_comentarios_entrenador).

const NORTE = "b0000000-0000-4000-8000-000000000001";

const fila = (id: string, leido: boolean, cambios: Record<string, unknown> = {}) => ({
  id,
  texto: `Comentario ${id}`,
  creado_en: "2026-12-10T23:14:00Z",
  editado: false,
  leido,
  entrenamiento_id: "e1",
  entrenamiento_titulo: "Piernas pesado",
  entrenamiento_inicio: "2026-12-10T21:05:00Z",
  autor_nombre: "Elena",
  autor_apellido: "Esposito",
  ...cambios,
});

type Respuesta = { data: unknown; error: unknown };
const mockDatos: {
  red: boolean;
  lista: Respuesta;
  noLeidos: Respuesta;
  marcados: string[][];
} = { red: true, lista: { data: [], error: null }, noLeidos: { data: [], error: null }, marcados: [] };

jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: async (nombre: string, args: Record<string, unknown>) => {
      if (nombre === "mis_comentarios") return mockDatos.lista;
      if (nombre === "comentarios_no_leidos") return mockDatos.noLeidos;
      if (nombre === "marcar_comentarios_leidos") {
        mockDatos.marcados.push(args.p_ids as string[]);
        return { data: (args.p_ids as string[]).length, error: null };
      }
      return { data: [], error: null };
    },
  },
}));
jest.mock("@/offline/red", () => ({
  hayRed: async () => mockDatos.red,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/estado/progreso", () => ({ useProgreso: () => ({ entrenamientos: [], origen: "servidor", reintentar: () => {} }) }));
jest.mock("@/estado/sesion-en-vivo", () => ({
  tituloSesionVacia: () => "Entrenamiento",
  useEmpezarSesion: () => ({ disponible: true, empezar: () => {}, dialogo: null }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({
    nombre: "Cadena Norte",
    colorAcento: "#ff7a3d",
    servicio: "activo",
    membresia: "si",
    cadena: { id: "b0000000-0000-4000-8000-000000000001", nombre: "Cadena Norte", colorAcento: null, roles: ["socio"], sedes: [], moduloMaquinas: false },
    recargar: () => {},
    avisoCanje: null,
  }),
}));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: { user: { id: "yo", email: "socia@ejemplo.test" } }, cargando: false, cerrarSesion: jest.fn() }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: "kg", tema: "oscuro", escala: 1, entrenosVisibles: false },
    perfil: { nombre: "Martina", apellido: "González" },
    cambiar: () => {},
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
  renderRouter({ _layout: Layout, inicio: Inicio, perfil: Perfil, comentarios: Comentarios, privacidad: () => null }, { initialUrl: url });

beforeEach(async () => {
  mockDatos.red = true;
  mockDatos.lista = { data: [], error: null };
  mockDatos.noLeidos = { data: [], error: null };
  mockDatos.marcados = [];
  await AsyncStorage.clear();
});

describe("Inicio", () => {
  it("muestra la tarjeta con los no leídos y abre los comentarios", async () => {
    mockDatos.noLeidos = {
      data: [{ cantidad: 2, ultimo_texto: "Ojo con la rodilla", ultimo_autor_nombre: "Diego", ultimo_autor_apellido: "Esteban" }],
      error: null,
    };
    await abrir("/inicio");
    expect(await screen.findByText("2 comentarios nuevos")).toBeTruthy();
    expect(screen.getByText("Diego E.: «Ojo con la rodilla»")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("tarjeta-comentarios"));
    expect(await screen.findByTestId("pantalla-comentarios")).toBeTruthy();
  });

  it("sin no leídos no hay tarjeta", async () => {
    mockDatos.noLeidos = { data: [{ cantidad: 0, ultimo_texto: null, ultimo_autor_nombre: null, ultimo_autor_apellido: null }], error: null };
    await abrir("/inicio");
    expect(await screen.findByTestId("tarjeta-semana")).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId("tarjeta-comentarios")).toBeNull());
  });
});

describe("Perfil", () => {
  it("tiene la entrada con la cantidad de no leídos", async () => {
    mockDatos.noLeidos = { data: [{ cantidad: 1, ultimo_texto: "Bien", ultimo_autor_nombre: "Elena", ultimo_autor_apellido: null }], error: null };
    await abrir("/perfil");
    expect(await screen.findByText("Comentarios de tu entrenador")).toBeTruthy();
    expect(await screen.findByLabelText("1 sin leer")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("ir-comentarios"));
    expect(await screen.findByTestId("pantalla-comentarios")).toBeTruthy();
  });
});

describe("Comentarios de tu entrenador", () => {
  it("separa nuevos y anteriores, y al abrir con conexión marca leídos solo los nuevos", async () => {
    mockDatos.lista = {
      data: [fila("c1", false, { editado: true }), fila("c2", false), fila("c3", true, { autor_nombre: "Laura", autor_apellido: "Vega" })],
      error: null,
    };
    await abrir("/comentarios");
    expect(await screen.findByText("Comentario c1")).toBeTruthy();
    expect(screen.getByText("Nuevos")).toBeTruthy();
    expect(screen.getByText("Anteriores")).toBeTruthy();
    expect(screen.getByTestId("nuevo-c1")).toBeTruthy();
    expect(screen.getByTestId("nuevo-c2")).toBeTruthy();
    expect(screen.queryByTestId("nuevo-c3")).toBeNull();
    expect(screen.getByText("Laura V.")).toBeTruthy();
    expect(screen.getAllByText("Piernas pesado · jueves 10/12").length).toBe(3);
    await waitFor(() => expect(mockDatos.marcados).toEqual([["c1", "c2"]]));
    // La marca "Nuevo" sigue hasta salir de la pantalla.
    expect(screen.getByTestId("nuevo-c1")).toBeTruthy();
  });

  it("sin comentarios explica cómo llegan y ofrece ir a Privacidad", async () => {
    await abrir("/comentarios");
    expect(await screen.findByText("Todavía no tenés comentarios")).toBeTruthy();
    expect(screen.getByTestId("ir-privacidad")).toBeTruthy();
    expect(mockDatos.marcados).toEqual([]);
  });

  it("sin conexión muestra lo último que bajó y no marca nada", async () => {
    await AsyncStorage.setItem(
      `comentarios:yo:${NORTE}`,
      JSON.stringify([
        {
          id: "c9",
          texto: "Guardado en el teléfono",
          creadoEn: "2026-12-10T23:14:00Z",
          editado: false,
          leido: false,
          entrenamientoId: "e1",
          entrenamientoTitulo: "Piernas pesado",
          entrenamientoInicio: "2026-12-10T21:05:00Z",
          autorNombre: "Diego",
          autorApellido: "Esteban",
        },
      ]),
    );
    mockDatos.red = false;
    mockDatos.lista = { data: null, error: { message: "Network request failed" } };
    await abrir("/comentarios");
    expect(await screen.findByTestId("aviso-sin-conexion")).toBeTruthy();
    expect(await screen.findByText("Guardado en el teléfono")).toBeTruthy();
    expect(mockDatos.marcados).toEqual([]);
  });

  it("con error del servidor avisa y deja reintentar", async () => {
    mockDatos.lista = { data: null, error: { message: "fallo" } };
    await abrir("/comentarios");
    expect(await screen.findByTestId("aviso-error")).toBeTruthy();
    mockDatos.lista = { data: [fila("c1", true)], error: null };
    await fireEvent.press(screen.getByTestId("reintentar"));
    expect(await screen.findByText("Comentario c1")).toBeTruthy();
  });

  it("guarda la primera página para mirarla sin conexión", async () => {
    mockDatos.lista = { data: [fila("c1", true)], error: null };
    await abrir("/comentarios");
    expect(await screen.findByText("Comentario c1")).toBeTruthy();
    await waitFor(async () => expect(await AsyncStorage.getItem(`comentarios:yo:${NORTE}`)).toContain("Comentario c1"));
  });
});
