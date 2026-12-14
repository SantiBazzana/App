import type { ResultadoAnalisisIa } from "@app/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import * as ImagePicker from "expo-image-picker";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import LayoutNutricion from "@/app/nutricion/_layout";
import Agregar from "@/app/nutricion/agregar";
import Foto from "@/app/nutricion/foto";
import FotoResultado from "@/app/nutricion/foto-resultado";
import { FotosPorRevisar } from "@/componentes/nutricion/FotosPorRevisar";
import * as libDiario from "@/lib/diario";
import * as libFoto from "@/lib/foto-plato";
import type { AccesoIa, FotoAnalizada, FotoPendiente } from "@/lib/foto-plato";

// Foto del plato (C-29) con el router real: un test por escenario de la spec foto-del-plato-en-la-app.
// La red (lib/foto-plato y la búsqueda) se reemplaza por dobles; los cálculos de @app/shared son los reales.

const PAN = "a0000000-0000-4000-8000-000000000001";

const mockDatos: {
  red: boolean;
  acceso: AccesoIa;
  consentido: boolean;
  foto: FotoAnalizada | null;
  pendientes: FotoPendiente[];
  conFoto: boolean;
} = {
  red: true,
  acceso: { habilitada: true, restantes: 2, tope: 3 },
  consentido: true,
  foto: null,
  pendientes: [],
  conFoto: false,
};
const mockOtorgar = jest.fn(async () => ({ ok: true as const }));

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/estado/red", () => ({ useHayRed: () => mockDatos.red }));
jest.mock("@/estado/ejercicios", () => ({ useContextoEjercicios: () => ({ gimnasioId: "norte", usuarioId: "yo" }) }));
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: "file:///plato.jpg", width: 3000, height: 2000 }] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock("@/lib/foto-plato", () => ({
  traerAccesoIa: jest.fn(async () => mockDatos.acceso),
  analizarFoto: jest.fn(async () => ({ ok: true, fotoId: "f1", analisis: "listo" })),
  traerFotoAnalizada: jest.fn(async () => mockDatos.foto),
  fotoDeAnalisis: jest.fn(async () => "f1"),
  traerFotosPorRevisar: jest.fn(async () => mockDatos.pendientes),
  urlDeFotoDeComida: jest.fn(async () => null),
  momentoConFoto: jest.fn(async () => mockDatos.conFoto),
  confirmarComida: jest.fn(async () => ({ ok: true })),
  descartarFoto: jest.fn(async () => ({ ok: true })),
}));
jest.mock("@/lib/diario", () => {
  const real = jest.requireActual<typeof import("@/lib/diario")>("@/lib/diario");
  return {
    ...real,
    traerRecientes: jest.fn(async () => []),
    buscarAlimentos: jest.fn(async (_g: string, texto: string) =>
      [
        { id: PAN, nombre: "Pan", marca: null, fuente: "usda", kcal100g: 260, proteinas100g: 9, carbohidratos100g: 55, grasas100g: 3, porciones: [] },
        { id: "a0000000-0000-4000-8000-000000000002", nombre: "Aceite de girasol", marca: null, fuente: "usda", kcal100g: 884, proteinas100g: 0, carbohidratos100g: 0, grasas100g: 100, porciones: [] },
      ].filter((a) => a.nombre.toLowerCase().includes(texto.toLowerCase())),
    ),
  };
});
jest.mock("@/estado/comidas-guardadas", () => ({
  mostrarAvisoNutricion: () => {},
  useBorrarComidaGuardada: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useCargarComidaGuardada: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useComidasGuardadas: () => ({ data: [] }),
  useFavoritos: () => ({ data: [] }),
  useRenombrarComidaGuardada: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
jest.mock("@/estado/propios", () => ({ useBusquedaRecetas: () => ({ data: [], isPending: false }) }));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: "kg", tema: "oscuro", escala: 1, entrenosVisibles: false },
    perfil: { nombre: "Sofía", apellido: null },
    cambiar: () => {},
  }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({ nombre: "Cadena Norte", colorAcento: "#ff7a3d", servicio: "activo", membresia: "activa", cadena: { id: "norte", colorAcento: null, roles: ["socio"], sedes: [] } }),
}));
jest.mock("@/estado/consentimientos", () => ({
  useConsentimientos: () => ({
    vigente: () => (mockDatos.consentido ? { tipo: "fotos_ia", version: "v1", otorgadoEn: "2026-12-01T10:00:00Z" } : undefined),
    otorgar: mockOtorgar,
  }),
}));

const resultado = (extra: Partial<ResultadoAnalisisIa> = {}): ResultadoAnalisisIa => ({
  version: 1,
  sin_alimentos: false,
  alimentos: [
    { nombre: "Puré de papas", nombre_detectado: "puré", gramos: 200, confianza: 0.9, fuente: "base", alimento_id: PAN, kcal: 300, proteinas: 6, carbohidratos: 40, grasas: 12, modelo: { kcal: 300, proteinas: 6, carbohidratos: 40, grasas: 12 } },
    { nombre: "Salsa de la casa", nombre_detectado: "salsa", gramos: 30, confianza: 0.5, fuente: "modelo", alimento_id: null, kcal: 22, proteinas: 0.5, carbohidratos: 2, grasas: 1.4, modelo: { kcal: 22, proteinas: 0.5, carbohidratos: 2, grasas: 1.4 } },
  ],
  preguntas: [
    { clave: "aceite_manteca", destacada: true },
    { clave: "salsas_aderezos", destacada: false },
    { clave: "azucar_bebidas", destacada: false },
  ],
  ...extra,
});

const foto = (extra: Partial<FotoAnalizada> = {}): FotoAnalizada => ({
  id: "f1",
  fecha: "2026-12-14",
  momento: "almuerzo",
  ruta: "yo/norte/f1.jpg",
  estado: "listo",
  resultado: resultado(),
  cerrada: false,
  ...extra,
});

function Diario() {
  return <FotosPorRevisar />;
}

const rutas = {
  _layout: () => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
      <Slot />
    </QueryClientProvider>
  ),
  "(tabs)/nutricion": Diario,
  "nutricion/_layout": LayoutNutricion,
  "nutricion/agregar": Agregar,
  "nutricion/foto": Foto,
  "nutricion/foto-resultado": FotoResultado,
};

const AGREGAR = "/nutricion/agregar?fecha=2026-12-14&momento=almuerzo";
const RESULTADO = "/nutricion/foto-resultado?fotoId=f1";

const tocar = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const responderTodo = async (valor = "No") => {
  for (const pregunta of ["¿Aceite o manteca?", "¿Salsas o aderezos?", "¿Azúcar en la bebida?"]) {
    await fireEvent.press(await screen.findByLabelText(`${pregunta} ${valor}`));
  }
};

beforeEach(() => {
  jest.clearAllMocks();
  mockDatos.red = true;
  mockDatos.acceso = { habilitada: true, restantes: 2, tope: 3 };
  mockDatos.consentido = true;
  mockDatos.foto = foto();
  mockDatos.pendientes = [];
  mockDatos.conFoto = false;
});

describe("Acceso y consentimiento", () => {
  it("con la IA encendida muestra el acceso y los análisis que quedan", async () => {
    await renderRouter(rutas, { initialUrl: AGREGAR });
    expect(await screen.findByTestId("foto-plato")).toBeTruthy();
    expect(screen.getByText("Te quedan 2 análisis hoy")).toBeTruthy();
  });

  it("con la IA apagada no hay ningún acceso", async () => {
    mockDatos.acceso = { habilitada: false, restantes: 3, tope: 3 };
    await renderRouter(rutas, { initialUrl: AGREGAR });
    await waitFor(() => expect(libFoto.traerAccesoIa).toHaveBeenCalled());
    expect(screen.queryByTestId("foto-plato")).toBeNull();
  });

  it("sin cuota no abre la cámara y ofrece buscar o carga rápida", async () => {
    mockDatos.acceso = { habilitada: true, restantes: 0, tope: 3 };
    await renderRouter(rutas, { initialUrl: AGREGAR });
    await tocar("foto-plato");
    expect(await screen.findByText("Llegaste al límite de hoy")).toBeTruthy();
    expect(screen.getByTestId("limite-buscar")).toBeTruthy();
    expect(screen.getByTestId("limite-carga-rapida")).toBeTruthy();
    expect(screen.queryByTestId("sacar-foto")).toBeNull();
  });

  it("la primera vez pide el consentimiento antes de elegir la foto", async () => {
    mockDatos.consentido = false;
    await renderRouter(rutas, { initialUrl: AGREGAR });
    await tocar("foto-plato");
    expect(screen.queryByTestId("sacar-foto")).toBeNull();
    await tocar("aceptar-fotos");
    expect(mockOtorgar).toHaveBeenCalledWith(["fotos_ia"]);
    expect(await screen.findByTestId("sacar-foto")).toBeTruthy();
  });

  it("'Ahora no' no saca ni sube nada", async () => {
    mockDatos.consentido = false;
    await renderRouter(rutas, { initialUrl: AGREGAR });
    await tocar("foto-plato");
    await tocar("ahora-no");
    expect(screen.queryByTestId("sacar-foto")).toBeNull();
    expect(mockOtorgar).not.toHaveBeenCalled();
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(libFoto.analizarFoto).not.toHaveBeenCalled();
  });

  it("sin permiso de cámara lo explica y deja elegir de las fotos", async () => {
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({ granted: false } as ImagePicker.CameraPermissionResponse);
    await renderRouter(rutas, { initialUrl: AGREGAR });
    await tocar("foto-plato");
    await tocar("sacar-foto");
    expect(await screen.findByTestId("sin-permiso")).toBeTruthy();
    expect(screen.getByTestId("elegir-de-fotos")).toBeTruthy();
  });
});

describe("Vista previa", () => {
  const previa = async () => {
    await renderRouter(rutas, { initialUrl: AGREGAR });
    await tocar("foto-plato");
    await tocar("sacar-foto");
    await screen.findByTestId("usar-foto");
  };

  it("no sube nada hasta 'Usar esta foto'", async () => {
    await previa();
    await tocar("cerrar-foto");
    expect(libFoto.analizarFoto).not.toHaveBeenCalled();
  });

  it("al usarla la analiza para ese día y momento y muestra el resultado", async () => {
    await previa();
    await tocar("usar-foto");
    expect(libFoto.analizarFoto).toHaveBeenCalledWith("norte", { uri: "file:///plato.jpg", width: 3000, height: 2000 }, "2026-12-14", "almuerzo");
    expect(await screen.findByTestId("items-del-plato")).toBeTruthy();
  });

  it("sin conexión no deja usarla y ofrece cargar a mano", async () => {
    await previa();
    jest.mocked(libFoto.analizarFoto).mockResolvedValueOnce({ ok: false, codigo: "SIN_CONEXION" });
    await tocar("usar-foto");
    expect(await screen.findByTestId("sin-conexion")).toBeTruthy();
    expect(screen.getByTestId("cargar-a-mano")).toBeTruthy();
  });
});

describe("Resultado y guardado", () => {
  it("muestra totales, el aviso de estimación y marca lo estimado", async () => {
    await renderRouter(rutas, { initialUrl: RESULTADO });
    expect(await screen.findByTestId("total-kcal")).toHaveTextContent("322");
    expect(screen.getByTestId("aviso-estimacion")).toBeTruthy();
    expect(screen.getAllByText("Estimado por la IA")).toHaveLength(1);
  });

  it("cambiar los gramos recalcula en proporción", async () => {
    await renderRouter(rutas, { initialUrl: RESULTADO });
    await tocar("item-0");
    await fireEvent.changeText(await screen.findByTestId("campo-gramos"), "100");
    await tocar("listo-gramos");
    expect(screen.getByTestId("total-kcal")).toHaveTextContent("172");
  });

  it("no deja guardar hasta responder las tres preguntas", async () => {
    await renderRouter(rutas, { initialUrl: RESULTADO });
    expect(await screen.findByText("Faltan responder 3 preguntas")).toBeTruthy();
    await tocar("guardar-plato");
    expect(libFoto.confirmarComida).not.toHaveBeenCalled();
    await responderTodo();
    expect(screen.getByText("Guardar en Almuerzo")).toBeTruthy();
  });

  it("sin alimentos en la lista no se puede guardar", async () => {
    await renderRouter(rutas, { initialUrl: RESULTADO });
    await tocar("quitar-1");
    await tocar("quitar-0");
    await responderTodo();
    await tocar("guardar-plato");
    expect(libFoto.confirmarComida).not.toHaveBeenCalled();
  });

  it("'Sí' en aceite abre la búsqueda escrita y suma lo elegido", async () => {
    await renderRouter(rutas, { initialUrl: RESULTADO });
    await fireEvent.press(await screen.findByLabelText("¿Aceite o manteca? Sí"));
    expect(await screen.findByDisplayValue("aceite")).toBeTruthy();
    await tocar("plato-resultado-a0000000-0000-4000-8000-000000000002");
    await fireEvent.changeText(await screen.findByTestId("campo-gramos"), "10");
    await tocar("listo-gramos");
    expect(screen.getByText("Aceite de girasol")).toBeTruthy();
    expect(screen.getByTestId("total-kcal")).toHaveTextContent("410");
  });

  it("guarda los del análisis con su confianza y los sumados sin ella, en el momento elegido", async () => {
    await renderRouter(rutas, { initialUrl: RESULTADO });
    await tocar("agregar-al-plato");
    await fireEvent.changeText(await screen.findByTestId("buscar-para-plato"), "pan");
    await tocar(`plato-resultado-${PAN}`);
    await fireEvent.changeText(await screen.findByTestId("campo-gramos"), "60");
    await tocar("listo-gramos");
    await responderTodo();
    await fireEvent.press(screen.getByLabelText("Cena"));
    await tocar("guardar-plato");
    expect(libFoto.confirmarComida).toHaveBeenCalledWith("f1", "2026-12-14", "cena", [
      { alimentoId: PAN, gramos: 200, confianza: 0.9 },
      { nombre: "Salsa de la casa", gramos: 30, kcal: 22, proteinas: 0.5, carbohidratos: 2, grasas: 1.4, confianza: 0.5 },
      { alimentoId: PAN, gramos: 60 },
    ]);
  });

  it("avisa si el momento ya tiene una foto", async () => {
    mockDatos.conFoto = true;
    await renderRouter(rutas, { initialUrl: RESULTADO });
    expect(await screen.findByTestId("ya-tiene-foto")).toBeTruthy();
  });

  it("descartar pide confirmación", async () => {
    await renderRouter(rutas, { initialUrl: RESULTADO });
    await tocar("descartar-foto");
    expect(libFoto.descartarFoto).not.toHaveBeenCalled();
    await fireEvent.press(await screen.findByLabelText("Descartar"));
    expect(libFoto.descartarFoto).toHaveBeenCalledWith("f1", "yo/norte/f1.jpg");
  });

  it("una foto ya confirmada no se vuelve a guardar", async () => {
    mockDatos.foto = foto({ cerrada: true });
    await renderRouter(rutas, { initialUrl: RESULTADO });
    expect(await screen.findByTestId("foto-no-disponible")).toBeTruthy();
    expect(screen.queryByTestId("guardar-plato")).toBeNull();
  });
});

describe("Estados del análisis", () => {
  it.each([
    ["reintentando", foto({ estado: "reintentando", resultado: null }), "reintentando"],
    ["sin alimentos", foto({ resultado: resultado({ sin_alimentos: true, alimentos: [] }) }), "sin-alimentos"],
    ["error", foto({ estado: "error", resultado: null }), "error-analisis"],
  ])("%s ofrece la carga manual", async (_nombre, datos, testID) => {
    mockDatos.foto = datos;
    await renderRouter(rutas, { initialUrl: RESULTADO });
    expect(await screen.findByTestId(testID)).toBeTruthy();
    await tocar("cargar-a-mano");
    expect(await screen.findByTestId("pantalla-agregar")).toBeTruthy();
  });
});

describe("Fotos por revisar", () => {
  it("lista las pendientes y abre la elegida en su momento", async () => {
    mockDatos.pendientes = [{ id: "f1", fecha: "2026-12-14", momento: "almuerzo", ruta: "yo/norte/f1.jpg", estado: "listo" }];
    await renderRouter(rutas, { initialUrl: "/nutricion" });
    expect(await screen.findByText("Lista para revisar")).toBeTruthy();
    await tocar("por-revisar-f1");
    expect(await screen.findByTestId("items-del-plato")).toBeTruthy();
  });

  it("el aviso abre la foto de ese análisis", async () => {
    await renderRouter(rutas, { initialUrl: "/nutricion/foto-resultado?analisisId=an1" });
    expect(await screen.findByTestId("items-del-plato")).toBeTruthy();
    expect(libFoto.fotoDeAnalisis).toHaveBeenCalledWith("an1");
    expect(libDiario.buscarAlimentos).not.toHaveBeenCalled();
  });
});
