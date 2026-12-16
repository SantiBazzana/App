import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Nutricion from "@/app/(tabs)/nutricion";
import LayoutNutricion from "@/app/nutricion/_layout";
import Agregar from "@/app/nutricion/agregar";
import DetalleAlimento from "@/app/nutricion/alimento";
import AlimentoPropioPantalla from "@/app/nutricion/alimento-propio";
import Escanear from "@/app/nutricion/escanear";
import { reiniciarBorrados } from "@/estado/diario";
import type { AlimentoEncontrado, ItemDiario } from "@/lib/diario";
import { hoyIso } from "@/lib/fecha";
import * as libCodigo from "@/lib/codigo-barras";
import * as libPropios from "@/lib/propios";
import type { AlimentoPropio, RecetaCompleta } from "@/lib/propios";

// Escaneo de código de barras (C-45) con el router real: un test por escenario de las specs
// codigo-de-barras-en-la-app y alimentos-propios-en-la-app. La red se reemplaza por dobles; los cálculos de @app/shared son los reales.

const mockDatos: {
  red: boolean;
  alimentos: AlimentoPropio[];
  recetas: RecetaCompleta[];
  catalogo: AlimentoEncontrado[];
  dias: Record<string, ItemDiario[]>;
} = { red: true, alimentos: [], recetas: [], catalogo: [], dias: {} };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/offline/red", () => ({
  ...jest.requireActual<typeof import("@/offline/red")>("@/offline/red"),
  hayRed: async () => mockDatos.red,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/lib/metas", () => ({
  ...jest.requireActual<typeof import("@/lib/metas")>("@/lib/metas"),
  traerMetas: jest.fn(async () => []),
}));
jest.mock("@/lib/diario", () => {
  const real = jest.requireActual<typeof import("@/lib/diario")>("@/lib/diario");
  return {
    ...real,
    traerDia: jest.fn(async (_g: string, _u: string, fecha: string) => mockDatos.dias[fecha] ?? []),
    traerAgua: jest.fn(async () => ({ totalMl: 0, ultimaId: null })),
    traerRecientes: jest.fn(async () => []),
    buscarAlimentos: jest.fn(async (_g: string, texto: string) => mockDatos.catalogo.filter((a) => a.nombre.toLowerCase().includes(texto.toLowerCase()))),
    traerAlimento: jest.fn(async (id: string) => {
      const a = mockDatos.catalogo.find((x) => x.id === id);
      return a ? { ...a } : null;
    }),
    agregarAComida: jest.fn(async () => ({ ok: true })),
    editarItem: jest.fn(async () => ({ ok: true })),
    borrarItem: jest.fn(async () => ({ ok: true })),
  };
});
jest.mock("@/lib/propios", () => {
  const real = jest.requireActual<typeof import("@/lib/propios")>("@/lib/propios");
  const resumen = (r: RecetaCompleta) => ({ ...r });
  return {
    ...real,
    traerMisAlimentos: jest.fn(async () => mockDatos.alimentos),
    traerAlimentoPropio: jest.fn(async (id: string) => mockDatos.alimentos.find((a) => a.id === id) ?? null),
    buscarRecetas: jest.fn(async (_g: string, texto: string) =>
      mockDatos.recetas.filter((r) => r.nombre.toLowerCase().includes(texto.trim().toLowerCase())).map(resumen),
    ),
    traerReceta: jest.fn(async (id: string) => mockDatos.recetas.find((r) => r.id === id) ?? null),
    guardarAlimentoPropio: jest.fn(async (_g: string, a: { nombre: string }) => {
      const id = `nuevo-${a.nombre}`;
      return { ok: true, dato: id };
    }),
    guardarReceta: jest.fn(async () => ({ ok: true, dato: "receta-nueva" })),
    darDeBajaAlimento: jest.fn(async (id: string) => {
      mockDatos.alimentos = mockDatos.alimentos.filter((a) => a.id !== id);
      return { ok: true };
    }),
    darDeBajaReceta: jest.fn(async () => ({ ok: true })),
  };
});
jest.mock("@/estado/offline", () => ({
  CLAVE_OFFLINE: "offline",
  useOffline: () => ({ ctx: { usuarioId: "yo", gimnasioId: "norte", base: { transaccion: (fn: (tx: unknown) => unknown) => fn({}) } } }),
}));
jest.mock("@/offline/progreso-local", () => ({
  entrenamientosLocales: async () => ({ entrenamientos: [], borrados: [] }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({
    nombre: "Cadena Norte",
    colorAcento: "#ff7a3d",
    servicio: "activo",
    membresia: "activa",
    cadena: { id: "norte", nombre: "Cadena Norte", colorAcento: null, roles: ["socio"], sedes: [], moduloMaquinas: false },
    recargar: () => {},
    avisoCanje: null,
  }),
}));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: { user: { id: "yo" } }, cargando: false, cerrarSesion: async () => {} }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: "kg", tema: "oscuro", escala: 1, entrenosVisibles: false },
    perfil: { nombre: "Sofía", apellido: null },
    cambiar: () => {},
  }),
}));
jest.mock("@/estado/consentimientos", () => ({
  useConsentimientos: () => ({
    legal: "al-dia",
    vigentes: [],
    nutricionBloqueada: false,
    vigente: (tipo: string) => (tipo === "registro_nutricional" ? { tipo, version: "v1", otorgadoEn: "2026-12-01T10:00:00Z" } : undefined),
    otorgar: async () => ({ ok: true }),
    retirar: async () => ({ ok: true }),
  }),
}));

jest.mock("@/lib/codigo-barras", () => ({
  ...jest.requireActual<typeof import("@/lib/codigo-barras")>("@/lib/codigo-barras"),
  buscarPorCodigo: jest.fn(),
}));
const mockCamara = { permiso: { granted: true, canAskAgain: true } as { granted: boolean; canAskAgain: boolean }, codigo: "7790742014122" };
jest.mock("expo-camera", () => {
  const { Pressable, Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    useCameraPermissions: () => [mockCamara.permiso, jest.fn()],
    CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: (r: { data: string }) => void }) => (
      <Pressable testID="camara" onPress={() => onBarcodeScanned({ data: mockCamara.codigo })}>
        <Text>cámara</Text>
      </Pressable>
    ),
  };
});

const escribir = async (testID: string, valor: string) => fireEvent.changeText(screen.getByTestId(testID), valor);

const buscar = () => jest.mocked(libCodigo.buscarPorCodigo);
const guardarAlimento = () => jest.mocked(libPropios.guardarAlimentoPropio);
const CODIGO = "7790742014122";

const producto = (extra: Partial<AlimentoEncontrado> = {}): AlimentoEncontrado => ({
  id: "crema",
  nombre: "Crema para batir",
  marca: "Marca ejemplo",
  fuente: "open_food_facts",
  kcal100g: 340,
  proteinas100g: 2,
  carbohidratos100g: 3,
  grasas100g: 36,
  porciones: [],
  ...extra,
});

const borradorIncompleto = {
  codigo: "7790580143701",
  nombre: "Gelatina de uva",
  marca: "Arcor",
  categoria: "otros" as const,
  kcal100g: 358,
  proteinas100g: 6,
  carbohidratos100g: null,
  grasas100g: null,
  fibra100g: null,
  azucares100g: null,
  sodioMg100g: null,
  porcion: { nombre: "porción", gramos: 8 },
  faltan: ["carbohidratos", "grasas"] as ("carbohidratos" | "grasas")[],
};

const abrir = (url: string) =>
  renderRouter(
    {
      _layout: Layout,
      "(tabs)/nutricion": Nutricion,
      "nutricion/_layout": LayoutNutricion,
      "nutricion/agregar": Agregar,
      "nutricion/alimento": DetalleAlimento,
      "nutricion/alimento-propio": AlimentoPropioPantalla,
      "nutricion/escanear": Escanear,
    },
    { initialUrl: url },
  );

const HOY = hoyIso();
const ESCANEAR = `/nutricion/escanear?fecha=${HOY}&momento=desayuno`;

function Layout() {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={cliente}>
      <Slot />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  reiniciarBorrados();
  mockDatos.red = true;
  mockDatos.alimentos = [];
  mockDatos.recetas = [];
  mockDatos.catalogo = [];
  mockDatos.dias = {};
  mockCamara.permiso = { granted: true, canAskAgain: true };
  mockCamara.codigo = CODIGO;
});

describe("Requirement: Escanear un producto desde Agregar", () => {
  it("Agregar ofrece «Escanear código»", async () => {
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    const boton = await screen.findByTestId("escanear-codigo");
    expect(boton.props.accessibilityState?.disabled).toBe(false);
    expect(screen.queryByTestId("escanear-sin-conexion")).toBeNull();
  });

  it("la cámara lee EAN y UPC y explica qué hacer", async () => {
    await abrir(ESCANEAR);
    expect(await screen.findByTestId("escaner")).toBeTruthy();
    expect(screen.getByText("Apuntá al código de barras del envase. Se lee solo.")).toBeTruthy();
  });

  it("sin conexión no se puede escanear y se explica", async () => {
    mockDatos.red = false;
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    expect(await screen.findByText("Para escanear necesitás internet. Podés usar tus recientes.")).toBeTruthy();
    expect(screen.getByTestId("escanear-codigo").props.accessibilityState?.disabled).toBe(true);
  });

  it("un producto encontrado abre su detalle con la atribución de Open Food Facts", async () => {
    mockDatos.catalogo = [producto()];
    buscar().mockResolvedValue({ ok: true, dato: { tipo: "encontrado", alimentoId: "crema", origen: "open_food_facts" } });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByTestId("camara"));
    expect(await screen.findByText("Crema para batir")).toBeTruthy();
    expect(buscar()).toHaveBeenCalledWith("norte", CODIGO);
    expect(screen.getByTestId("atribucion-off").props.children).toContain("Open Food Facts");
    expect(screen.getByText(/sin verificar/)).toBeTruthy();
  });

  it("mientras busca muestra el código y se puede cancelar", async () => {
    let resolver: (v: Awaited<ReturnType<typeof libCodigo.buscarPorCodigo>>) => void = () => {};
    buscar().mockReturnValue(new Promise((r) => (resolver = r)));
    await abrir(ESCANEAR);
    const camara = await screen.findByTestId("camara");
    await fireEvent.press(camara);
    expect(await screen.findByText("Buscando el producto…")).toBeTruthy();
    expect(screen.getByText(CODIGO)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("cancelar-busqueda"));
    expect(await screen.findByTestId("escaner")).toBeTruthy();
    // La respuesta tardía no mueve nada.
    await act(async () => resolver({ ok: true, dato: { tipo: "encontrado", alimentoId: "crema", origen: "base" } }));
    expect(screen.getByTestId("escaner")).toBeTruthy();
  });
});

describe("Requirement: Producto que falta o está incompleto", () => {
  it("un producto no encontrado abre «Crear alimento» con el código fijo y se guarda con él", async () => {
    buscar().mockResolvedValue({
      ok: true,
      dato: { tipo: "borrador", motivo: "no_encontrado", borrador: { ...borradorIncompleto, codigo: CODIGO, nombre: null, marca: null, kcal100g: null, proteinas100g: null, porcion: null, faltan: [] } },
    });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByTestId("camara"));
    expect(await screen.findByText(/No encontramos este producto/)).toBeTruthy();
    expect(screen.getByTestId("codigo-fijo").props.children).toBe(CODIGO);
    await escribir("campo-nombre", "Queso crema");
    await escribir("campo-porcion-gramos", "100");
    await escribir("campo-kcal", "250");
    await escribir("campo-proteinas", "6");
    await escribir("campo-carbohidratos", "4");
    await escribir("campo-grasas", "23");
    await fireEvent.press(screen.getByTestId("guardar-alimento"));
    await waitFor(() => expect(guardarAlimento()).toHaveBeenCalled());
    expect(guardarAlimento().mock.calls[0]![1]).toMatchObject({ nombre: "Queso crema", codigoBarras: CODIGO });
  });

  it("un producto incompleto precarga lo que tiene y marca lo que falta", async () => {
    buscar().mockResolvedValue({ ok: true, dato: { tipo: "borrador", motivo: "incompleto", borrador: borradorIncompleto } });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByTestId("camara"));
    expect(await screen.findByText(/Faltan datos de este producto/)).toBeTruthy();
    expect(screen.getByTestId("campo-nombre").props.value).toBe("Gelatina de uva");
    expect(screen.getByTestId("campo-marca").props.value).toBe("Arcor");
    expect(screen.getByTestId("campo-porcion-gramos").props.value).toBe("8");
    expect(screen.getByTestId("campo-kcal").props.value).toBe("28,6");
    expect(screen.getAllByText("Falta")).toHaveLength(2);
    await escribir("campo-carbohidratos", "6,7");
    expect(screen.getAllByText("Falta")).toHaveLength(1);
  });

  it("un código que el socio ya cargó se avisa en vez de duplicarlo", async () => {
    buscar().mockResolvedValue({ ok: true, dato: { tipo: "borrador", motivo: "no_encontrado", borrador: { ...borradorIncompleto, faltan: [] } } });
    guardarAlimento().mockResolvedValueOnce({ ok: false, codigo: "CODIGO_REPETIDO", mensaje: "Ya tenés un alimento con este código. Buscalo en Mis alimentos." });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByTestId("camara"));
    await screen.findByTestId("codigo-fijo");
    await escribir("campo-carbohidratos", "6");
    await escribir("campo-grasas", "0");
    await fireEvent.press(screen.getByTestId("guardar-alimento"));
    expect(await screen.findByText(/Ya tenés un alimento con este código/)).toBeTruthy();
  });
});

describe("Requirement: Errores del escaneo", () => {
  it.each([
    [{ ok: false, codigo: "DEMASIADAS_CONSULTAS", mensaje: "x" }, "Muchas búsquedas seguidas"],
    [{ ok: true, dato: { tipo: "no_disponible" } }, "No pudimos consultar Open Food Facts"],
    [{ ok: false, codigo: "ERROR", mensaje: "x" }, "No pudimos buscar el producto"],
  ] as const)("%j muestra «%s» con salida a buscar por nombre", async (respuesta, titulo) => {
    buscar().mockResolvedValue(respuesta as never);
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByTestId("camara"));
    expect(await screen.findByText(titulo)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("volver-a-escanear"));
    expect(await screen.findByTestId("escaner")).toBeTruthy();
  });

  it("con Open Food Facts caído se puede cargar el producto a mano con el código puesto", async () => {
    buscar().mockResolvedValue({ ok: true, dato: { tipo: "no_disponible" } });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByTestId("camara"));
    await fireEvent.press(await screen.findByTestId("cargar-a-mano"));
    expect(await screen.findByTestId("codigo-fijo")).toBeTruthy();
    expect(screen.getByTestId("codigo-fijo").props.children).toBe(CODIGO);
  });

  it("«Buscar por nombre» vuelve a Agregar", async () => {
    buscar().mockResolvedValue({ ok: false, codigo: "DEMASIADAS_CONSULTAS", mensaje: "x" });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByTestId("camara"));
    await fireEvent.press(await screen.findByTestId("buscar-por-nombre"));
    expect(await screen.findByTestId("pantalla-agregar")).toBeTruthy();
  });

  it("«Volver» en la cámara sale a Agregar, también después de pasar por escribir el código", async () => {
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByText("Escribir el código"));
    await fireEvent.press(screen.getAllByLabelText("Volver a escanear")[0]!);
    await fireEvent.press(await screen.findByText("‹ Volver"));
    expect(await screen.findByTestId("pantalla-agregar")).toBeTruthy();
  });

  it("sin permiso de cámara también se puede volver", async () => {
    mockCamara.permiso = { granted: false, canAskAgain: false };
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByText("‹ Volver"));
    expect(await screen.findByTestId("pantalla-agregar")).toBeTruthy();
    mockCamara.permiso = { granted: true, canAskAgain: true };
  });

  it("un código mal escrito se marca sin cerrar el campo", async () => {
    buscar().mockResolvedValue({ ok: false, codigo: "CODIGO_INVALIDO", mensaje: "x" });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByText("Escribir el código"));
    await escribir("campo-codigo", "7790580143702");
    await fireEvent.press(screen.getByTestId("buscar-codigo"));
    expect((await screen.findAllByText("Ese código no parece válido. Revisá los números o volvé a escanear.")).length).toBeGreaterThan(0);
    expect(buscar()).toHaveBeenCalledWith("norte", "7790580143702");
  });

  it("escribir el código a mano busca igual que escanearlo", async () => {
    mockDatos.catalogo = [producto()];
    buscar().mockResolvedValue({ ok: true, dato: { tipo: "encontrado", alimentoId: "crema", origen: "base" } });
    await abrir(ESCANEAR);
    await fireEvent.press(await screen.findByText("Escribir el código"));
    await escribir("campo-codigo", "7790742014122");
    await fireEvent.press(screen.getByTestId("buscar-codigo"));
    expect(await screen.findByText("Crema para batir")).toBeTruthy();
  });

  it("sin permiso de cámara se puede escribir el código", async () => {
    mockCamara.permiso = { granted: false, canAskAgain: false };
    await abrir(ESCANEAR);
    expect(await screen.findByTestId("sin-permiso-camara")).toBeTruthy();
    expect(screen.getByText("Necesitamos la cámara")).toBeTruthy();
    await fireEvent.press(screen.getByText("Escribir el código"));
    expect(await screen.findByTestId("campo-codigo")).toBeTruthy();
  });
});
