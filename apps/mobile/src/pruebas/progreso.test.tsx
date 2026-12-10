import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, within } from "@testing-library/react-native";
import { fechaDeDia, fechaLocal, lunesDeSemana, semanaLocal, type EntrenamientoParaProgreso } from "@app/shared";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Inicio from "@/app/(tabs)/inicio";
import FichaEjercicio from "@/app/ejercicios/[id]/index";
import PantallaProgreso from "@/app/progreso";
import * as libEjercicios from "@/lib/ejercicios";
import type { Ejercicio } from "@/lib/ejercicios";
import { formatearPeso } from "@/lib/formato";
import type { RecordConFecha } from "@/lib/progreso";
import type { SesionLocalDeEjercicio } from "@/offline/progreso-local";

// Pantallas del progreso (C-18) con el router real. La capa de datos (estado/progreso, con la mezcla
// probada en lib/progreso y offline/progreso-local) se reemplaza por dobles; así se prueba la UI.

const ZONA = "America/Argentina/Buenos_Aires";

const mockDatos: {
  unidad: "kg" | "lb";
  entrenamientos: EntrenamientoParaProgreso[];
  origen: "cargando" | "servidor" | "sin_conexion" | "error";
  reintentar: jest.Mock;
  sesiones: SesionLocalDeEjercicio[];
  records: RecordConFecha[];
} = { unidad: "kg", entrenamientos: [], origen: "servidor", reintentar: jest.fn(), sesiones: [], records: [] };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/lib/progreso", () => ({
  ...jest.requireActual<typeof import("@/lib/progreso")>("@/lib/progreso"),
  zonaDelTelefono: () => "America/Argentina/Buenos_Aires",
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
    preferencias: { unidadPeso: mockDatos.unidad, tema: "oscuro", escala: 1, entrenosVisibles: false },
    perfil: { nombre: "Sofía", apellido: null },
    cambiar: () => {},
  }),
}));
jest.mock("@/estado/sesion-en-vivo", () => ({
  tituloSesionVacia: () => "Entrenamiento",
  useEmpezarSesion: () => ({ disponible: true, empezar: jest.fn(), dialogo: null }),
}));
jest.mock("@/estado/progreso", () => ({
  useProgreso: () => ({ entrenamientos: mockDatos.entrenamientos, origen: mockDatos.origen, reintentar: mockDatos.reintentar }),
  useInfoEjercicios: () =>
    new Map([
      ["curl", { nombre: "Curl de bíceps", musculoPrimario: "biceps", musculosSecundarios: ["antebrazos"] }],
      ["sentadilla", { nombre: "Sentadilla", musculoPrimario: "cuadriceps", musculosSecundarios: [] }],
    ]),
  useProgresoDeEjercicio: () => ({
    sesiones: mockDatos.sesiones,
    records: mockDatos.records,
    origen: mockDatos.origen,
    cargando: false,
    reintentar: mockDatos.reintentar,
  }),
}));
jest.mock("@/lib/ejercicios", () => ({
  ...jest.requireActual<typeof import("@/lib/ejercicios")>("@/lib/ejercicios"),
  obtenerEjercicio: jest.fn(),
  urlFirmada: jest.fn(),
}));

const CURL: Ejercicio = {
  id: "curl",
  ambito: "global",
  gimnasioId: null,
  usuarioId: null,
  nombre: "Curl de bíceps",
  equipamiento: "barra",
  musculoPrimario: "biceps",
  musculosSecundarios: ["antebrazos"],
  tipo: "peso_reps",
  instrucciones: null,
  erroresComunes: null,
  mediaPath: null,
  duplicadoDe: null,
};

// Fechas relativas a la semana en curso: el lunes de esta semana y el de la anterior, al mediodía.
const semanaActual = semanaLocal(new Date(), ZONA);
const mediodia = (fecha: string) => `${fecha}T12:00:00-03:00`;
const LUNES = lunesDeSemana(semanaActual);
const MARTES = fechaDeDia(semanaActual * 7 - 3 + 1);
const LUNES_ANTERIOR = lunesDeSemana(semanaActual - 1);

const entreno = (id: string, titulo: string, fecha: string, volumenKg: number, ejercicios: EntrenamientoParaProgreso["ejercicios"]): EntrenamientoParaProgreso => ({
  id,
  titulo,
  inicio: mediodia(fecha),
  fin: mediodia(fecha).replace("12:00", "13:00"),
  duracionS: 3600,
  volumenKg,
  reps: 30,
  series: ejercicios.reduce((n, e) => n + e.series, 0),
  ejercicios,
});

const ENTRENOS = [
  entreno("e1", "Piernas", LUNES_ANTERIOR, 4000, [{ ejercicioId: "sentadilla", series: 4 }]),
  entreno("e2", "Brazos", LUNES, 1000, [{ ejercicioId: "curl", series: 4 }]),
  entreno("e3", "Full body", MARTES, 2000, [
    { ejercicioId: "curl", series: 3 },
    { ejercicioId: "sentadilla", series: 3 },
  ]),
];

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
    { _layout: Layout, "(tabs)/inicio": Inicio, progreso: PantallaProgreso, "ejercicios/[id]/index": FichaEjercicio },
    { initialUrl: url },
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockDatos.unidad = "kg";
  mockDatos.entrenamientos = ENTRENOS;
  mockDatos.origen = "servidor";
  mockDatos.sesiones = [];
  mockDatos.records = [];
  jest.mocked(libEjercicios.obtenerEjercicio).mockResolvedValue(CURL);
});

describe("Requirement: Resumen semanal en Inicio", () => {
  it("muestra entrenamientos, racha y volumen reales de la semana y abre el progreso", async () => {
    await abrir("/inicio");
    expect(screen.getByTestId("inicio-entrenamientos")).toHaveTextContent(/^2/);
    expect(screen.getByTestId("inicio-racha")).toHaveTextContent(/^2/);
    expect(screen.getByTestId("inicio-volumen")).toHaveTextContent(formatearPeso(3000, "kg"), { exact: false });
    await fireEvent.press(screen.getByTestId("ver-progreso"));
    expect(await screen.findByTestId("pantalla-progreso")).toBeTruthy();
  });

  it("sin conexión lo avisa y usa los datos del teléfono", async () => {
    mockDatos.origen = "sin_conexion";
    await abrir("/inicio");
    expect(screen.getByTestId("inicio-sin-conexion")).toBeTruthy();
  });

  it("en libras convierte solo al mostrar", async () => {
    mockDatos.unidad = "lb";
    await abrir("/inicio");
    expect(screen.getByTestId("inicio-volumen")).toHaveTextContent(formatearPeso(3000, "lb"), { exact: false });
  });
});

describe("Requirement: Pantalla de progreso", () => {
  it("muestra totales, racha y el gráfico semanal con su descripción accesible", async () => {
    await abrir("/progreso");
    expect(screen.getByTestId("total-entrenamientos")).toHaveTextContent(/^3/);
    expect(screen.getByTestId("total-racha")).toHaveTextContent(/^2/);
    expect(screen.getByTestId("total-periodo")).toHaveTextContent(formatearPeso(7000, "kg"));
    expect(screen.getByLabelText(/^Volumen por semana, últimas 13 semanas/)).toBeTruthy();
    await fireEvent.press(screen.getByRole("radio", { name: "Repeticiones" }));
    expect(screen.getByTestId("total-periodo")).toHaveTextContent("90");
    await fireEvent.press(screen.getByRole("radio", { name: "1 año" }));
    expect(screen.getByLabelText(/^Repeticiones por semana, últimas 52 semanas/)).toBeTruthy();
  });

  it("el calendario marca los días entrenados y muestra los entrenamientos del día tocado", async () => {
    await abrir("/progreso");
    // Si el lunes de esta semana es del mes anterior, se navega hacia atrás.
    if (LUNES.slice(0, 7) !== fechaLocal(new Date(), ZONA).slice(0, 7)) {
      await fireEvent.press(screen.getByTestId("mes-anterior"));
    }
    await fireEvent.press(screen.getByTestId(`dia-${LUNES}`));
    const lista = screen.getByTestId("entrenos-del-dia");
    expect(within(lista).getByText("Brazos")).toBeTruthy();
    expect(within(lista).queryByText("Full body")).toBeNull();
  });

  it("el mapa muscular cuenta las series de la semana y navega a la anterior", async () => {
    await abrir("/progreso");
    // Curl 4 + 3 series al bíceps; sentadilla 3 a cuádriceps; antebrazos como secundario (0,5 c/u).
    expect(screen.getByTestId("musculo-biceps")).toHaveTextContent(/7 series/);
    expect(screen.getByTestId("musculo-antebrazos")).toHaveTextContent(/3,5 series/);
    expect(screen.getByLabelText(/^Mapa muscular: Bíceps 7 series/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("semana-anterior"));
    expect(screen.getByTestId("musculo-cuadriceps")).toHaveTextContent(/4 series/);
    expect(screen.queryByTestId("musculo-biceps")).toBeNull();
  });

  it("Tus ejercicios abre la ficha con su historial", async () => {
    await abrir("/progreso");
    await fireEvent.press(screen.getByTestId("ejercicio-curl"));
    expect(await screen.findByTestId("historial-vacio")).toBeTruthy();
  });

  it("sin entrenamientos invita a empezar", async () => {
    mockDatos.entrenamientos = [];
    await abrir("/progreso");
    expect(screen.getByText("Todavía no hay progreso para mostrar")).toBeTruthy();
    expect(screen.getByTestId("empezar-progreso")).toBeTruthy();
  });

  it("si falla el servidor lo avisa y permite reintentar", async () => {
    mockDatos.origen = "error";
    await abrir("/progreso");
    expect(screen.getByTestId("aviso-error")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("reintentar"));
    expect(mockDatos.reintentar).toHaveBeenCalled();
  });

  it("sin conexión avisa que los totales pueden ser menores", async () => {
    mockDatos.origen = "sin_conexion";
    await abrir("/progreso");
    expect(screen.getByTestId("aviso-sin-conexion")).toHaveTextContent(/últimos 90 días/);
  });
});

describe("Requirement: Tu historial con progreso", () => {
  const serie = (pesoKg: number, reps: number) => ({ tipoSerie: "normal" as const, pesoKg, reps, completada: true });

  beforeEach(() => {
    mockDatos.sesiones = [
      { entrenamientoId: "e2", inicio: mediodia(LUNES), tipo: "peso_reps", pesoCorporalKg: null, series: [serie(30, 10), serie(35, 6)] },
      { entrenamientoId: "e3", inicio: mediodia(MARTES), tipo: "peso_reps", pesoCorporalKg: null, series: [serie(40, 5), serie(32.5, 8)] },
    ];
    mockDatos.records = [{ tipo: "mayor_peso", valor: 40, logradoEn: mediodia(MARTES), pesoKg: 40, reps: 5 }];
  });

  it("muestra mejor peso, mejor serie y 1RM, el gráfico, los récords y las últimas sesiones", async () => {
    await abrir("/ejercicios/curl");
    const historial = await screen.findByTestId("historial-ejercicio");
    expect(within(historial).getByText(formatearPeso(40, "kg"))).toBeTruthy();
    expect(within(historial).getByText("40 × 5")).toBeTruthy();
    // Epley: 40 × (1 + 5/30) = 46,67.
    expect(within(historial).getByText(formatearPeso(40 * (1 + 5 / 30), "kg"))).toBeTruthy();
    expect(within(historial).getByLabelText(/^1RM por sesión/)).toBeTruthy();
    expect(within(screen.getByTestId("records-ejercicio")).getByText(formatearPeso(40, "kg"))).toBeTruthy();
    const ultimas = screen.getByTestId("ultimas-sesiones");
    expect(within(ultimas).getByText(/Full body/)).toBeTruthy();
    expect(within(ultimas).getByText(/Brazos/)).toBeTruthy();
  });

  it("cambia la métrica del gráfico", async () => {
    await abrir("/ejercicios/curl");
    await screen.findByTestId("historial-ejercicio");
    await fireEvent.press(screen.getByRole("radio", { name: "Volumen" }));
    expect(screen.getByLabelText(/^Volumen por sesión/)).toBeTruthy();
  });

  it("con una sola sesión explica que no hay evolución todavía", async () => {
    mockDatos.sesiones = mockDatos.sesiones.slice(0, 1);
    await abrir("/ejercicios/curl");
    expect(await screen.findByText(/Con una sola sesión/)).toBeTruthy();
  });

  it("en libras muestra los valores convertidos", async () => {
    mockDatos.unidad = "lb";
    await abrir("/ejercicios/curl");
    const historial = await screen.findByTestId("historial-ejercicio");
    expect(within(historial).getByText(formatearPeso(40, "lb"))).toBeTruthy();
  });

  it("sin sesiones muestra el estado vacío", async () => {
    mockDatos.sesiones = [];
    await abrir("/ejercicios/curl");
    expect(await screen.findByTestId("historial-vacio")).toBeTruthy();
  });
});
