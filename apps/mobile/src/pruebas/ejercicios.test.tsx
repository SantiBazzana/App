import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Entrenamiento from "@/app/(tabs)/entrenamiento";
import FichaEjercicio from "@/app/ejercicios/[id]/index";
import EditarEjercicio from "@/app/ejercicios/[id]/editar";
import Biblioteca from "@/app/ejercicios/index";
import NuevoEjercicio from "@/app/ejercicios/nuevo";
import * as lib from "@/lib/ejercicios";
import type { Ejercicio } from "@/lib/ejercicios";

// Pantallas de la biblioteca (C-11) con el router real. El acceso a datos (lib/ejercicios, con sus
// propios tests) se reemplaza por dobles; la cadena y la sesión, por valores fijos.

const mockContexto: { servicio: "activo" | "suspendido" } = { servicio: "activo" };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({
    nombre: "Cadena Norte",
    colorAcento: "#ff7a3d",
    servicio: mockContexto.servicio,
    membresia: "activa",
    cadena: { id: "norte", nombre: "Cadena Norte", colorAcento: null, roles: ["socio"], sedes: [], moduloMaquinas: false },
    recargar: () => {},
    avisoCanje: null,
  }),
}));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: { user: { id: "yo" } }, cargando: false, cerrarSesion: async () => {} }),
}));
jest.mock("@/lib/ejercicios", () => {
  const real = jest.requireActual<typeof import("@/lib/ejercicios")>("@/lib/ejercicios");
  return {
    ...real,
    buscarEjercicios: jest.fn(),
    obtenerEjercicio: jest.fn(),
    crearEjercicio: jest.fn(),
    editarEjercicio: jest.fn(),
    duplicarEjercicio: jest.fn(),
    borrarEjercicio: jest.fn(),
    borrarFotoSinUso: jest.fn(),
    subirFoto: jest.fn(),
    urlFirmada: jest.fn(),
  };
});
const mockLib = jest.mocked(lib);

const ej = (id: string, nombre: string, extra: Partial<Ejercicio> = {}): Ejercicio => ({
  id,
  ambito: "global",
  gimnasioId: null,
  usuarioId: null,
  nombre,
  equipamiento: "barra",
  musculoPrimario: "biceps",
  musculosSecundarios: [],
  tipo: "peso_reps",
  instrucciones: null,
  erroresComunes: null,
  mediaPath: null,
  duplicadoDe: null,
  ...extra,
});

const GLOBAL = ej("g1", "Curl de bíceps con barra", { instrucciones: "Codos pegados al cuerpo." });
const DEL_GIMNASIO = ej("m1", "Aducción en máquina", { ambito: "gimnasio", gimnasioId: "norte", equipamiento: "maquina", musculoPrimario: "aductores" });
const PROPIO = ej("p1", "Remo con toalla", { ambito: "personal", gimnasioId: "norte", usuarioId: "yo", erroresComunes: "Encorvar la espalda." });
const COPIA = ej("c1", "Curl de bíceps con barra (copia)", { ambito: "personal", gimnasioId: "norte", usuarioId: "yo", duplicadoDe: "g1" });
// Ordenados por nombre, como los devuelve buscar_ejercicios sin texto.
const TODOS = [DEL_GIMNASIO, GLOBAL, COPIA, PROPIO];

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
      "(tabs)/entrenamiento": Entrenamiento,
      "ejercicios/index": Biblioteca,
      "ejercicios/[id]/index": FichaEjercicio,
      "ejercicios/[id]/editar": EditarEjercicio,
      "ejercicios/nuevo": NuevoEjercicio,
    },
    { initialUrl: url },
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockContexto.servicio = "activo";
  mockLib.buscarEjercicios.mockImplementation(async (f) => {
    if (f.texto.trim()) return TODOS.filter((e) => e.nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(f.texto.trim().toLowerCase()));
    return TODOS;
  });
  mockLib.obtenerEjercicio.mockImplementation(async (id) => {
    const e = TODOS.find((x) => x.id === id);
    if (!e) throw new lib.ErrorEjercicio("EJERCICIO_INEXISTENTE");
    return e;
  });
});

describe("Requirement: Acceso a la biblioteca", () => {
  it("la fila Ejercicios de Entrenamiento abre la biblioteca", async () => {
    await abrir("/entrenamiento");
    await fireEvent.press(screen.getByTestId("abrir-ejercicios"));
    expect(await screen.findByTestId("biblioteca")).toBeTruthy();
  });
});

describe("Requirement: Buscar ejercicios", () => {
  it("busca sin acentos y resalta la coincidencia", async () => {
    await abrir("/ejercicios");
    await screen.findByText("Aducción en máquina");
    await fireEvent.changeText(screen.getByTestId("buscar-ejercicio"), "biceps");
    await waitFor(() => expect(mockLib.buscarEjercicios).toHaveBeenLastCalledWith(expect.objectContaining({ texto: "biceps", gimnasioId: "norte" }), 0));
    await waitFor(() => expect(screen.queryByText("Aducción en máquina")).toBeNull());
    expect((await screen.findAllByText("bíceps")).length).toBeGreaterThan(0);
    expect(screen.getByTestId("cantidad")).toHaveTextContent(/^2 ejercicios$/);
  });

  it("sin resultados ofrece crear el ejercicio con el nombre escrito", async () => {
    await abrir("/ejercicios");
    await fireEvent.changeText(screen.getByTestId("buscar-ejercicio"), "remo con banda");
    expect(await screen.findByText('No encontramos "remo con banda"')).toBeTruthy();
    await fireEvent.press(screen.getByText('Crear "remo con banda"'));
    expect(await screen.findByTestId("formulario-ejercicio")).toBeTruthy();
    expect(screen.getByTestId("campo-nombre").props.value).toBe("remo con banda");
  });
});

describe("Requirement: Recientes y lista completa", () => {
  it("Recientes vacío y lista A–Z con marcas de ámbito", async () => {
    await abrir("/ejercicios");
    expect(await screen.findByText("Recientes")).toBeTruthy();
    // "A": la cabecera de la letra y la miniatura de Aductores.
    expect((await screen.findAllByText("A")).length).toBe(2);
    expect(screen.getByText("C")).toBeTruthy();
    expect(screen.getByText("R")).toBeTruthy();
    expect(screen.getByText("Del gimnasio")).toBeTruthy();
    expect(screen.getAllByText("Personal").length).toBe(2);
  });
});

describe("Requirement: Filtrar por equipamiento y músculo", () => {
  it("elige dos músculos, el chip muestra el primero +1 y la búsqueda usa ambos", async () => {
    await abrir("/ejercicios");
    await screen.findByText("Aducción en máquina");
    await fireEvent.press(screen.getByTestId("filtro-musculo"));
    await fireEvent.press(await screen.findByLabelText("Hombros"));
    await fireEvent.press(screen.getByLabelText("Trapecios"));
    await fireEvent.press(screen.getByTestId("aplicar-filtro"));
    await waitFor(() =>
      expect(mockLib.buscarEjercicios).toHaveBeenLastCalledWith(expect.objectContaining({ musculos: ["hombros", "trapecios"], equipamientos: [] }), 0),
    );
    expect(screen.getByTestId("filtro-musculo")).toHaveTextContent(/^Hombros \+1/);
    expect(screen.queryByText("Recientes")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Limpiar"));
    await waitFor(() => expect(mockLib.buscarEjercicios).toHaveBeenLastCalledWith(expect.objectContaining({ musculos: [] }), 0));
  });
});

describe("Requirement: Sin conexión y cadena suspendida", () => {
  it("sin conexión: aviso y Reintentar", async () => {
    mockLib.buscarEjercicios.mockRejectedValueOnce(new lib.ErrorEjercicio("SIN_CONEXION"));
    await abrir("/ejercicios");
    expect(await screen.findByTestId("sin-conexion")).toBeTruthy();
    await fireEvent.press(screen.getByText("Reintentar"));
    expect(await screen.findByText("Aducción en máquina")).toBeTruthy();
  });

  it("cadena suspendida: se lee pero no se crea ni se duplica", async () => {
    mockContexto.servicio = "suspendido";
    await abrir("/ejercicios");
    expect(await screen.findByTestId("ejercicios-suspendido")).toBeTruthy();
    expect(screen.getByTestId("crear-ejercicio")).toBeDisabled();
    await fireEvent.press(await screen.findByTestId("ejercicio-g1"));
    expect(await screen.findByTestId("duplicar")).toBeDisabled();
  });
});

describe("Requirement: Ficha del ejercicio", () => {
  it("global: marcador sin imagen, tipo con lo que registra, instrucciones e historial vacío; solo Duplicar", async () => {
    await abrir("/ejercicios/g1");
    expect(await screen.findByTestId("marcador-ejercicio")).toBeTruthy();
    expect(screen.getByText("Peso y repeticiones")).toBeTruthy();
    expect(screen.getByText("peso + reps")).toBeTruthy();
    expect(screen.getByText("Codos pegados al cuerpo.")).toBeTruthy();
    expect(screen.queryByText("Errores comunes")).toBeNull();
    expect(screen.getByText("Tu historial")).toBeTruthy();
    expect(screen.getByTestId("duplicar")).toBeTruthy();
    expect(screen.queryByTestId("mas-acciones")).toBeNull();
  });

  it("del gimnasio: tampoco se edita ni se borra", async () => {
    await abrir("/ejercicios/m1");
    expect(await screen.findByTestId("duplicar")).toBeTruthy();
    expect(screen.queryByTestId("mas-acciones")).toBeNull();
  });
});

describe("Requirement: Duplicar y editar la copia", () => {
  it("duplicar abre la copia", async () => {
    mockLib.duplicarEjercicio.mockResolvedValue("c1");
    await abrir("/ejercicios/g1");
    await fireEvent.press(await screen.findByTestId("duplicar"));
    expect(await screen.findByText("Curl de bíceps con barra (copia)")).toBeTruthy();
    expect(mockLib.duplicarEjercicio).toHaveBeenCalledWith("g1", "norte");
    expect(screen.getByTestId("mas-acciones")).toBeTruthy();
  });
});

describe("Requirement: Editar y borrar un ejercicio personal", () => {
  it("borrar pide confirmación y vuelve a la biblioteca", async () => {
    mockLib.borrarEjercicio.mockResolvedValue();
    await abrir("/ejercicios");
    await fireEvent.press(await screen.findByTestId("ejercicio-p1"));
    await fireEvent.press(await screen.findByTestId("mas-acciones"));
    await fireEvent.press(await screen.findByLabelText("Borrar"));
    expect(await screen.findByText('¿Borrar "Remo con toalla"?')).toBeTruthy();
    await fireEvent.press(within(screen.getByTestId("dialogo")).getByRole("button", { name: "Borrar" }));
    await waitFor(() => expect(mockLib.borrarEjercicio).toHaveBeenCalledWith("p1"));
    expect(await screen.findByTestId("biblioteca")).toBeTruthy();
  });

  it("editar guarda los cambios", async () => {
    mockLib.editarEjercicio.mockResolvedValue();
    await abrir("/ejercicios/p1/editar");
    const nombre = await screen.findByTestId("campo-nombre");
    await fireEvent.changeText(nombre, "Remo con toalla a una mano");
    await fireEvent.press(screen.getByTestId("guardar"));
    await waitFor(() =>
      expect(mockLib.editarEjercicio).toHaveBeenCalledWith("p1", expect.objectContaining({ nombre: "Remo con toalla a una mano", erroresComunes: "Encorvar la espalda." }), null),
    );
  });
});

describe("Requirement: Crear un ejercicio personal", () => {
  const completar = async () => {
    await fireEvent.changeText(await screen.findByTestId("campo-nombre"), "Remo con banda");
    await fireEvent.press(screen.getByTestId("campo-equipamiento"));
    await fireEvent.press(await screen.findByLabelText("Banda de resistencia"));
    await fireEvent.press(screen.getByTestId("campo-primario"));
    await fireEvent.press(await screen.findByLabelText("Dorsales"));
    expect(screen.getByTestId("guardar")).toBeDisabled();
    await fireEvent.press(screen.getByTestId("campo-tipo"));
    await fireEvent.press(await screen.findByLabelText("Peso y repeticiones, peso + reps"));
  };

  it("Guardar se habilita con los obligatorios y crea el ejercicio", async () => {
    mockLib.crearEjercicio.mockResolvedValue("p1");
    await abrir("/ejercicios/nuevo");
    expect(await screen.findByTestId("guardar")).toBeDisabled();
    await completar();
    expect(screen.getByTestId("guardar")).not.toBeDisabled();
    await fireEvent.press(screen.getByTestId("guardar"));
    await waitFor(() =>
      expect(mockLib.crearEjercicio).toHaveBeenCalledWith(
        "norte",
        "yo",
        expect.objectContaining({ nombre: "Remo con banda", equipamiento: "banda_resistencia", musculoPrimario: "dorsales", tipo: "peso_reps" }),
        null,
      ),
    );
    expect(await screen.findByText("Remo con toalla")).toBeTruthy();
  });

  it("nombre repetido: el error aparece bajo el campo", async () => {
    mockLib.crearEjercicio.mockRejectedValue(new lib.ErrorEjercicio("NOMBRE_REPETIDO"));
    await abrir("/ejercicios/nuevo");
    await completar();
    await fireEvent.press(screen.getByTestId("guardar"));
    expect(await screen.findByText("Ya tenés un ejercicio con ese nombre. Probá con otro.")).toBeTruthy();
  });
});
