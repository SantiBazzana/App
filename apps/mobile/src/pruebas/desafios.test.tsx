import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configure, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Inicio from "@/app/(tabs)/inicio";
import Perfil from "@/app/(tabs)/perfil";
import Detalle from "@/app/desafios/[id]";
import Desafios from "@/app/desafios/index";
import Logros from "@/app/logros";

// Desafíos y logros en la app (C-41, specs desafios-en-la-app y logros) con el router real.
// Las RPC se reemplazan por dobles; sus reglas se prueban con pgTAP (520 a 540).

// La primera carga (router real + copia en el teléfono) puede pasar el segundo por defecto.
configure({ asyncUtilTimeout: 5000 });

const desafio = (id: string, cambios: Record<string, unknown> = {}) => ({
  id,
  titulo: "Diciembre en movimiento",
  descripcion: "Cerrá el año entrenando.",
  tipo: "cantidad_entrenamientos",
  ejercicioId: null,
  ejercicioNombre: null,
  objetivo: 16,
  inicio: "2026-12-01",
  fin: "2026-12-31",
  rankingVisible: true,
  estado: "en_curso",
  participantes: 38,
  participa: false,
  progreso: null,
  posicion: null,
  alias: null,
  aliasOculto: false,
  ...cambios,
});
const anotado = { participa: true, progreso: 9, posicion: 4, alias: "La Topo" };
const logro = (clave: string, avance: number, umbral: number, obtenido: string | null, visto: string | null = obtenido) => ({
  clave,
  metrica: "entrenamientos",
  umbral,
  avance,
  obtenido_en: obtenido,
  visto_en: visto,
});

type Respuesta = { data: unknown; error: unknown };
const mockDatos: {
  red: boolean;
  unidad: "kg" | "lb";
  desafios: unknown[];
  ranking: unknown[];
  logros: unknown[];
  participar: Respuesta;
  llamadas: [string, Record<string, unknown>][];
  pendientes: { inicio: string; estado: string }[];
} = { red: true, unidad: "kg", desafios: [], ranking: [], logros: [], participar: { data: null, error: null }, llamadas: [], pendientes: [] };

jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: async (nombre: string, args: Record<string, unknown>) => {
      mockDatos.llamadas.push([nombre, args]);
      if (!mockDatos.red) return { data: null, error: { message: "Network request failed" } };
      if (nombre === "desafios_de_la_app") return { data: { hoy: "2026-12-12", ultimoAlias: "La Topo", desafios: mockDatos.desafios }, error: null };
      if (nombre === "ranking_desafio") return { data: mockDatos.ranking, error: null };
      if (nombre === "mis_logros") return { data: mockDatos.logros, error: null };
      if (nombre === "participar_en_desafio") return mockDatos.participar;
      return { data: null, error: null };
    },
  },
}));
jest.mock("@/offline/red", () => ({
  hayRed: async () => mockDatos.red,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/estado/desafios-pendientes", () => ({ useSinSincronizar: () => mockDatos.pendientes }));
jest.mock("@/estado/comentarios", () => ({ useNoLeidos: () => null }));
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
    preferencias: { unidadPeso: mockDatos.unidad, tema: "oscuro", escala: 1, entrenosVisibles: false },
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
  renderRouter(
    { _layout: Layout, inicio: Inicio, perfil: Perfil, "desafios/index": Desafios, "desafios/[id]": Detalle, logros: Logros },
    { initialUrl: url },
  );

const llamadasA = (nombre: string) => mockDatos.llamadas.filter(([n]) => n === nombre).map(([, a]) => a);

beforeEach(async () => {
  Object.assign(mockDatos, { red: true, unidad: "kg", desafios: [], ranking: [], logros: [], participar: { data: null, error: null }, llamadas: [], pendientes: [] });
  await AsyncStorage.clear();
});

describe("Inicio", () => {
  it("muestra el desafío en el que participa y el logro sin ver", async () => {
    mockDatos.desafios = [desafio("d1", anotado)];
    mockDatos.logros = [logro("sesiones_50", 50, 50, "2026-12-12T12:00:00Z", null)];
    await abrir("/inicio");
    expect(await screen.findByText("9 de 16 días")).toBeTruthy();
    expect(screen.getByText("Puesto 4 de 38")).toBeTruthy();
    expect(screen.getByText("Faltan 19 días")).toBeTruthy();
    expect(screen.getByText("50 entrenamientos")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("tarjeta-logro"));
    expect(await screen.findByTestId("pantalla-logros")).toBeTruthy();
    await waitFor(() => expect(llamadasA("marcar_logros_vistos")[0]).toMatchObject({ p_claves: ["sesiones_50"] }));
  });

  it("sin desafíos en curso no hay tarjeta", async () => {
    mockDatos.desafios = [desafio("d2", { estado: "proximo" })];
    await abrir("/inicio");
    await waitFor(() => expect(llamadasA("desafios_de_la_app").length).toBeGreaterThan(0));
    expect(screen.queryByTestId("tarjeta-desafio")).toBeNull();
    expect(screen.queryByTestId("tarjeta-logro")).toBeNull();
  });
});

describe("Perfil", () => {
  it("tiene las filas de Desafíos y Logros con sus cuentas", async () => {
    mockDatos.desafios = [desafio("d1"), desafio("d3", { estado: "en_curso" })];
    mockDatos.logros = [logro("primer_entrenamiento", 1, 1, "2026-11-01T12:00:00Z"), logro("sesiones_10", 4, 10, null)];
    await abrir("/perfil");
    expect(await screen.findByText("2 en curso")).toBeTruthy();
    expect(screen.getByText("1 de 2")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("ir-desafios"));
    expect(await screen.findByTestId("pantalla-desafios")).toBeTruthy();
  });
});

describe("Lista de desafíos", () => {
  it("agrupa en curso, próximos y terminados", async () => {
    mockDatos.desafios = [
      desafio("d1", anotado),
      desafio("d2", { titulo: "Enero en movimiento", estado: "proximo", inicio: "2027-01-01", fin: "2027-01-31" }),
      desafio("d3", { titulo: "Noviembre en movimiento", estado: "terminado", inicio: "2026-11-01", fin: "2026-11-30", participa: true, progreso: 22, posicion: 2, alias: "La Topo" }),
    ];
    await abrir("/desafios");
    expect(await screen.findByText("16 días entrenados · faltan 19 días")).toBeTruthy();
    expect(screen.getByText("16 días entrenados · empieza el 1 de enero")).toBeTruthy();
    expect(screen.getByText("22 días · puesto 2 de 38")).toBeTruthy();
  });

  it("sin desafíos explica qué va a aparecer", async () => {
    await abrir("/desafios");
    expect(await screen.findByText("Todavía no hay desafíos")).toBeTruthy();
  });

  it("sin conexión muestra lo último y deshabilita las acciones", async () => {
    mockDatos.desafios = [desafio("d1", { ...anotado, alias: null, aliasOculto: true })];
    mockDatos.ranking = [{ posicion: 4, alias: null, progreso: 9, es_propia: true }];
    const primera = await abrir("/desafios/d1");
    expect(await screen.findByText("Alias oculto (vos)")).toBeTruthy();
    await waitFor(async () => expect((await AsyncStorage.getAllKeys()).length).toBeGreaterThanOrEqual(2));
    await primera.unmount();

    mockDatos.red = false;
    await abrir("/desafios/d1");
    expect(await screen.findByText("Esto es lo último que bajaste.")).toBeTruthy();
    expect(screen.getByText("El gimnasio ocultó tu alias")).toBeTruthy();
    expect(await screen.findByText("Alias oculto (vos)")).toBeTruthy();
    expect(screen.getByTestId("cambiar-alias").props.accessibilityState.disabled).toBe(true);
    expect(screen.getByTestId("salir").props.accessibilityState.disabled).toBe(true);
  });
});

describe("Detalle", () => {
  it("antes de participar no muestra el ranking y pide un alias", async () => {
    mockDatos.desafios = [desafio("d1")];
    await abrir("/desafios/d1");
    expect(await screen.findByText("38 personas participan. El ranking lo ven solo quienes participan.")).toBeTruthy();
    expect(llamadasA("ranking_desafio")).toHaveLength(0);
    await fireEvent.press(screen.getByTestId("participar"));
    expect(screen.getByDisplayValue("La Topo")).toBeTruthy();
    expect(screen.getByText("Los demás participantes y el gimnasio ven este alias y tu progreso. No ven tu nombre.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("confirmar-alias"));
    await waitFor(() => expect(llamadasA("participar_en_desafio")[0]).toEqual({ p_desafio: "d1", p_alias: "La Topo" }));
  });

  it("avisa que el alias está en uso y rechaza un email", async () => {
    mockDatos.desafios = [desafio("d1")];
    mockDatos.participar = { data: null, error: { message: "ALIAS_EN_USO" } };
    await abrir("/desafios/d1");
    await fireEvent.press(await screen.findByTestId("participar"));
    await fireEvent.changeText(screen.getByTestId("campo-alias"), "a@b.com");
    await fireEvent.press(screen.getByTestId("confirmar-alias"));
    expect(screen.getByText(/Usá de 3 a 20 letras o números/)).toBeTruthy();
    expect(llamadasA("participar_en_desafio")).toHaveLength(0);
    await fireEvent.changeText(screen.getByTestId("campo-alias"), "rayo verde");
    await fireEvent.press(screen.getByTestId("confirmar-alias"));
    expect(await screen.findByText("Ese alias ya está en uso en este desafío. Probá con otro.")).toBeTruthy();
  });

  it("sin ranking se suma sin alias", async () => {
    mockDatos.desafios = [desafio("d1", { rankingVisible: false })];
    await abrir("/desafios/d1");
    await fireEvent.press(await screen.findByTestId("participar"));
    expect(screen.queryByTestId("campo-alias")).toBeNull();
    await fireEvent.press(screen.getByTestId("confirmar-alias"));
    await waitFor(() => expect(llamadasA("participar_en_desafio")[0]).toEqual({ p_desafio: "d1", p_alias: undefined }));
  });

  it("con un puesto mayor que 50 muestra su fila aparte, objetivo cumplido y kilos en libras", async () => {
    mockDatos.unidad = "lb";
    mockDatos.desafios = [
      desafio("d1", { tipo: "volumen_ejercicio", ejercicioId: "e", ejercicioNombre: "Press de banca", objetivo: 1000, ...anotado, progreso: 1000, posicion: 63 }),
    ];
    mockDatos.ranking = [
      ...Array.from({ length: 50 }, (_, i) => ({ posicion: i + 1, alias: `Persona ${i + 1}`, progreso: 2000, es_propia: false })),
      { posicion: 63, alias: "La Topo", progreso: 1000, es_propia: true },
    ];
    await abrir("/desafios/d1");
    expect(await screen.findByText("La Topo (vos)")).toBeTruthy();
    expect(screen.getByText("63")).toBeTruthy();
    expect(screen.getByText("hasta el puesto 50")).toBeTruthy();
    expect(screen.getByText("Objetivo cumplido. Seguís sumando.")).toBeTruthy();
    expect(screen.getByText("2.204,6 lb en Press de banca · faltan 19 días")).toBeTruthy();
    expect(screen.queryByText(/ kg/)).toBeNull();
  });

  it("avisa los entrenamientos sin sincronizar y deja de participar", async () => {
    mockDatos.desafios = [desafio("d1", anotado)];
    mockDatos.pendientes = [{ inicio: "2026-12-11T15:00:00Z", estado: "pendiente" }];
    await abrir("/desafios/d1");
    expect(await screen.findByText("1 entrenamiento sin sincronizar")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("salir"));
    await fireEvent.press(screen.getByTestId("confirmar-salir"));
    await waitFor(() => expect(llamadasA("dejar_desafio")[0]).toEqual({ p_desafio: "d1" }));
  });

  it("el resultado final no deja salir ni cambiar el alias", async () => {
    mockDatos.desafios = [desafio("d1", { ...anotado, estado: "terminado", inicio: "2026-11-01", fin: "2026-11-30", progreso: 22, posicion: 2 })];
    mockDatos.ranking = [{ posicion: 2, alias: "La Topo", progreso: 22, es_propia: true }];
    await abrir("/desafios/d1");
    expect(await screen.findByText("Ranking final")).toBeTruthy();
    expect(screen.getByText("Objetivo cumplido")).toBeTruthy();
    expect(screen.queryByTestId("salir")).toBeNull();
    expect(screen.queryByTestId("cambiar-alias")).toBeNull();
  });
});

describe("Logros", () => {
  it("separa ganados y por ganar con su avance, también sin conexión", async () => {
    mockDatos.logros = [
      logro("primer_entrenamiento", 1, 1, "2026-11-01T12:00:00Z"),
      logro("sesiones_10", 10, 10, "2026-12-05T12:00:00Z"),
      logro("sesiones_50", 37, 50, null),
    ];
    const primera = await abrir("/logros");
    expect(await screen.findByText("Ganados · 2 de 3")).toBeTruthy();
    expect(screen.getByText("37 de 50")).toBeTruthy();
    expect(screen.getByText("5 de diciembre")).toBeTruthy();
    await waitFor(async () => expect((await AsyncStorage.getAllKeys()).length).toBeGreaterThan(0));
    await primera.unmount();

    mockDatos.red = false;
    await abrir("/logros");
    expect(await screen.findByText("Esto es lo último que bajaste.")).toBeTruthy();
    expect(screen.getByText("37 de 50")).toBeTruthy();
  });
});
