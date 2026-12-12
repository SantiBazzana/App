import * as Haptics from "expo-haptics";
import { AccessibilityInfo } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { randomUUID } from "node:crypto";
import * as Notifications from "expo-notifications";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import TabsLayout from "@/app/(tabs)/_layout";
import Entrenamiento from "@/app/(tabs)/entrenamiento";
import Inicio from "@/app/(tabs)/inicio";
import LayoutRutinas from "@/app/rutinas/_layout";
import DetalleRutina from "@/app/rutinas/[id]/index";
import LayoutSesion from "@/app/sesion/_layout";
import ElegirEjerciciosSesion from "@/app/sesion/elegir-ejercicios";
import PantallaSesion from "@/app/sesion/index";
import PantallaResumen from "@/app/sesion/resumen";
import { OfflineProvider } from "@/estado/offline";
import * as libEjercicios from "@/lib/ejercicios";
import type { Ejercicio } from "@/lib/ejercicios";
import * as lib from "@/lib/rutinas";
import type { DetalleRutina as Detalle, EjercicioEnRutina } from "@/lib/rutinas";
import type { DependenciasOffline } from "@/offline/arranque";
import { crearBaseLocal, type BaseLocal } from "@/offline/base/base-local";
import { migrar } from "@/offline/base/migraciones";
import { abrirMotorSqlJs } from "@/offline/base/motor-sqljs";
import { guardarAnterior } from "@/offline/cache-anterior";
import { guardarEjercicios, guardarRutina, type EjercicioSinConexion } from "@/offline/cache-catalogo";
import type { Contexto } from "@/offline/contexto";
import { servidorFalso } from "@/offline/pruebas/servidor-falso";
import * as sesionLocal from "@/offline/sesion-local";

// Sesión en vivo (C-16) con el router real y la capa offline real sobre SQLite en memoria (D14).
// Sesión, cadena y preferencias son valores fijos; rutinas y biblioteca, dobles.

// La pestaña de nutrición no importa acá: un reemplazo mínimo.
const Nutricion = () => null;
const Privacidad = () => null;

const USUARIO = "a0000000-0000-4000-8000-000000000001";
const CADENA = "b0000000-0000-4000-8000-000000000001";
const mockContexto: {
  unidad: "kg" | "lb";
  servicio: "activo" | "suspendido";
  entrenosVisibles: boolean;
  compartir: boolean;
  consentimientosCargados: boolean;
  red: boolean;
  alCambiarRed: ((hay: boolean) => void) | null;
} = { unidad: "kg", servicio: "activo", entrenosVisibles: false, compartir: false, consentimientosCargados: true, red: false, alCambiarRed: null };

const mockVistos: unknown[] = [];
jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: async (nombre: string, args: unknown) => {
      if (nombre !== "marcar_logros_vistos") return { data: null, error: { message: "sin dobles" } };
      mockVistos.push(args);
      return { data: null, error: null };
    },
  },
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({
    nombre: "Cadena Norte",
    colorAcento: "#ff7a3d",
    servicio: mockContexto.servicio,
    membresia: "activa",
    cadena: { id: "b0000000-0000-4000-8000-000000000001", nombre: "Cadena Norte", colorAcento: null, roles: ["socio"], sedes: [], moduloMaquinas: false },
    recargar: () => {},
    avisoCanje: null,
  }),
}));
jest.mock("@/estado/sesion", () => ({
  useSesion: () => ({ sesion: { user: { id: "a0000000-0000-4000-8000-000000000001" } }, cargando: false, cerrarSesion: async () => {} }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: mockContexto.unidad, tema: "oscuro", escala: 1, entrenosVisibles: mockContexto.entrenosVisibles },
    perfil: { nombre: "Sofía", apellido: null },
    cambiar: () => {},
  }),
}));
jest.mock("@/estado/consentimientos", () => {
  const vigentes = () =>
    mockContexto.compartir ? [{ tipo: "compartir_entrenador", version: "v1", otorgadoEn: "2026-11-28T10:00:00Z" }] : [];
  return {
    useConsentimientos: () => ({
      legal: mockContexto.consentimientosCargados ? "al-dia" : "cargando",
      vigentes: vigentes(),
      nutricionBloqueada: false,
      vigente: (tipo: string) => vigentes().find((c) => c.tipo === tipo),
      otorgar: async () => ({ ok: true }),
      retirar: async () => ({ ok: true }),
    }),
  };
});
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: "file:///camara/foto.jpg", width: 1200, height: 900 }] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: "file:///galeria/foto.jpg", width: 1200, height: 900 }] })),
}));
jest.mock("@/lib/rutinas", () => {
  const real = jest.requireActual<typeof import("@/lib/rutinas")>("@/lib/rutinas");
  return { ...real, listarRutinas: jest.fn(), listarCarpetas: jest.fn(), obtenerRutina: jest.fn() };
});
jest.mock("@/lib/ejercicios", () => {
  const real = jest.requireActual<typeof import("@/lib/ejercicios")>("@/lib/ejercicios");
  return { ...real, buscarEjercicios: jest.fn(), urlFirmada: jest.fn() };
});
const mockRutinas = jest.mocked(lib);
const mockEjercicios = jest.mocked(libEjercicios);
const notificaciones = jest.mocked(Notifications);

// ---------------------------------------------------------------------------
// Datos (ficticios)
// ---------------------------------------------------------------------------

const ID = {
  banca: "f1000000-0000-4000-8000-000000000001",
  sentadilla: "f1000000-0000-4000-8000-000000000002",
  curl: "f1000000-0000-4000-8000-000000000003",
  plancha: "f1000000-0000-4000-8000-000000000004",
  cinta: "f1000000-0000-4000-8000-000000000005",
  mancuernas: "f1000000-0000-4000-8000-000000000006",
  dominadas: "f1000000-0000-4000-8000-000000000007",
} as const;

const GUARDADOS: EjercicioSinConexion[] = [
  { id: ID.banca, nombre: "Press de banca", tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: ["triceps", "hombros"], mediaPath: null },
  { id: ID.sentadilla, nombre: "Sentadilla con barra", tipo: "peso_reps", musculoPrimario: "cuadriceps", musculosSecundarios: ["gluteos"], mediaPath: null },
  { id: ID.curl, nombre: "Curl de bíceps", tipo: "peso_reps", musculoPrimario: "biceps", musculosSecundarios: [], mediaPath: null },
  { id: ID.plancha, nombre: "Plancha", tipo: "duracion", musculoPrimario: "abdominales", musculosSecundarios: [], mediaPath: null },
  { id: ID.cinta, nombre: "Cinta", tipo: "distancia_duracion", musculoPrimario: "cuadriceps", musculosSecundarios: ["gluteos"], mediaPath: null },
  { id: ID.dominadas, nombre: "Dominadas", tipo: "reps_peso_corporal", musculoPrimario: "dorsales", musculosSecundarios: ["biceps"], mediaPath: null },
];

const MANCUERNAS: Ejercicio = {
  id: ID.mancuernas,
  ambito: "global",
  gimnasioId: null,
  usuarioId: null,
  nombre: "Press con mancuernas",
  equipamiento: "mancuerna",
  musculoPrimario: "pecho",
  musculosSecundarios: [],
  tipo: "peso_reps",
  instrucciones: null,
  erroresComunes: null,
  mediaPath: null,
  duplicadoDe: null,
};

const ej = (id: string, nombre: string, extra: Partial<EjercicioEnRutina> = {}): EjercicioEnRutina => ({
  id: `d-${id}`,
  ejercicioId: id,
  orden: 1,
  grupoSuperserie: null,
  seriesObjetivo: null,
  pesoObjetivoKg: null,
  repsObjetivo: null,
  repsMin: null,
  repsMax: null,
  duracionObjetivoS: null,
  distanciaObjetivoM: null,
  descansoS: null,
  notas: null,
  ejercicio: { id, nombre, tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: [], mediaPath: null, borrado: false },
  ...extra,
});

const rutina = (id: string, nombre: string, ejercicios: EjercicioEnRutina[]): Detalle => ({
  id,
  propietario: "socio",
  gimnasioId: CADENA,
  usuarioId: USUARIO,
  carpetaId: null,
  nombre,
  notas: null,
  esPlantilla: false,
  origenRutinaId: null,
  origenPropietario: null,
  ejercicios,
});

const TORSO = rutina("r-torso", "Torso", [ej(ID.banca, "Press de banca", { seriesObjetivo: 3, repsObjetivo: 10, pesoObjetivoKg: 40, descansoS: 120 })]);
const PIERNAS = rutina("r-piernas", "Piernas", [ej(ID.sentadilla, "Sentadilla con barra", { seriesObjetivo: 2, repsObjetivo: 8, pesoObjetivoKg: 60 })]);

// ---------------------------------------------------------------------------
// Montaje
// ---------------------------------------------------------------------------

let ctx: Contexto;

const servidor = servidorFalso();
const dependencias: DependenciasOffline = {
  servidor,
  hayRed: async () => mockContexto.red,
  fuentes: {
    escucharRed: (cb) => {
      mockContexto.alCambiarRed = cb;
      return () => undefined;
    },
    escucharPrimerPlano: () => () => undefined,
  },
  rutinas: { listarRutinas: async () => [], obtenerRutinas: async () => [] },
};

async function prepararBase(): Promise<BaseLocal> {
  const base = crearBaseLocal(await abrirMotorSqlJs());
  await migrar(base);
  ctx = { base, usuarioId: USUARIO, gimnasioId: CADENA, dispositivoId: "d0000000-0000-4000-8000-000000000001", ahora: () => new Date(), nuevoId: randomUUID };
  await guardarEjercicios(ctx, GUARDADOS);
  return base;
}

async function abrir(url: string, base: BaseLocal) {
  function Layout() {
    // gcTime infinito: al desmontar no quedan timers de 5 minutos que cuelguen a Jest.
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    return (
      <QueryClientProvider client={cliente}>
        <OfflineProvider abrir={async () => base} dependencias={dependencias} archivos={{ guardar: async (o) => o, borrar: async () => undefined }}>
          <Slot />
        </OfflineProvider>
      </QueryClientProvider>
    );
  }
  await renderRouter(
    {
      _layout: Layout,
      "(tabs)/_layout": TabsLayout,
      "(tabs)/inicio": Inicio,
      "(tabs)/entrenamiento": Entrenamiento,
      "(tabs)/nutricion": Nutricion,
      "rutinas/_layout": LayoutRutinas,
      "rutinas/[id]/index": DetalleRutina,
      "sesion/_layout": LayoutSesion,
      "sesion/index": PantallaSesion,
      "sesion/elegir-ejercicios": ElegirEjerciciosSesion,
      "sesion/resumen": PantallaResumen,
      privacidad: Privacidad,
    },
    { initialUrl: url },
  );
}

/** Abre la sesión con una rutina ya empezada en el teléfono. */
async function conSesion(plan: sesionLocal.Empezar) {
  const base = await prepararBase();
  await sesionLocal.empezar(ctx, plan);
  await abrir("/sesion", base);
  await screen.findByTestId("sesion");
}

/**
 * Espera a que la base llegue al estado esperado. Lee SQLite fuera de `act` (un `waitFor` con una
 * función asíncrona se superpone con el `act` de React) y entre intento e intento avanza el reloj falso.
 */
async function enLaBase(comprobar: () => Promise<void>) {
  for (let intento = 0; ; intento++) {
    try {
      await comprobar();
      return;
    } catch (e) {
      if (intento >= 40) throw e;
    }
    await act(async () => {
      jest.advanceTimersByTime(25);
    });
  }
}

const enCurso = async () => (await sesionLocal.sesionEnCurso(ctx))!;
const series = async (i = 0) => (await enCurso()).ejercicios[i]!.series;

const banca: sesionLocal.EjercicioParaEmpezar = { ejercicioId: ID.banca, tipoEjercicio: "peso_reps", seriesObjetivo: 3, repsObjetivo: 10, pesoObjetivoKg: 40, descansoS: 120 };
const sentadilla: sesionLocal.EjercicioParaEmpezar = { ejercicioId: ID.sentadilla, tipoEjercicio: "peso_reps", seriesObjetivo: 2 };

beforeEach(() => {
  jest.clearAllMocks();
  mockContexto.unidad = "kg";
  mockContexto.servicio = "activo";
  mockContexto.entrenosVisibles = false;
  mockContexto.compartir = false;
  mockContexto.consentimientosCargados = true;
  mockContexto.red = false;
  mockContexto.alCambiarRed = null;
  mockRutinas.listarRutinas.mockResolvedValue([]);
  mockRutinas.listarCarpetas.mockResolvedValue([]);
  mockRutinas.obtenerRutina.mockImplementation(async (id) => {
    const r = { "r-torso": TORSO, "r-piernas": PIERNAS }[id];
    if (!r) throw new lib.ErrorRutina("RUTINA_INEXISTENTE");
    return r;
  });
  mockEjercicios.buscarEjercicios.mockResolvedValue([MANCUERNAS]);
  notificaciones.getPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
  notificaciones.scheduleNotificationAsync.mockResolvedValue("aviso-1");
});

// ---------------------------------------------------------------------------
// 5.1 y 5.8 Empezar
// ---------------------------------------------------------------------------

describe("Requirement: Empezar una sesión", () => {
  it("Empezar un entrenamiento vacío desde Inicio", async () => {
    const base = await prepararBase();
    await abrir("/inicio", base);
    await waitFor(() => expect(screen.getByTestId("empezar-inicio")).toBeEnabled());
    await fireEvent.press(screen.getByTestId("empezar-inicio"));
    expect(await screen.findByTestId("sesion")).toBeTruthy();
    expect(screen.getByTestId("titulo-sesion")).toHaveTextContent(/^Entrenamiento del /);
    expect(screen.getByTestId("cronometro")).toHaveTextContent(/^0:0\d$/);
    expect(screen.getByText("+ Agregar ejercicio")).toBeTruthy();
    expect((await enCurso()).ejercicios).toEqual([]);
  });

  it("Empezar una rutina: se abre con sus series precargadas", async () => {
    const base = await prepararBase();
    await abrir("/rutinas/r-torso", base);
    await waitFor(() => expect(screen.getByTestId("empezar-rutina")).toBeEnabled());
    await fireEvent.press(screen.getByTestId("empezar-rutina"));
    expect(await screen.findByTestId("sesion")).toBeTruthy();
    expect(await screen.findByText("Press de banca")).toBeTruthy();
    const s = await series();
    expect(s).toHaveLength(3);
    expect(screen.getByTestId(`celda-${s[0]!.id}-pesoKg`).props.value).toBe("40");
    expect(screen.getByTestId(`celda-${s[0]!.id}-reps`).props.value).toBe("10");
  });

  it("con la cadena suspendida, empezar está deshabilitado", async () => {
    mockContexto.servicio = "suspendido";
    const base = await prepararBase();
    await abrir("/inicio", base);
    expect(await screen.findByTestId("empezar-inicio")).toBeDisabled();
  });
});

describe("Requirement: Una sola sesión en curso, siempre a mano", () => {
  it("Empezar con otra sesión en curso: pregunta y no crea nada hasta elegir; retomar vuelve a la sesión", async () => {
    const base = await prepararBase();
    await sesionLocal.empezar(ctx, { titulo: "Torso", rutinaId: null, ejercicios: [banca] });
    await abrir("/rutinas/r-piernas", base);
    await waitFor(() => expect(screen.getByTestId("empezar-rutina")).toBeEnabled());
    await fireEvent.press(screen.getByTestId("empezar-rutina"));
    const dialogo = await screen.findByTestId("dialogo-en-curso");
    expect(within(dialogo).getByText('Retomar "Torso"')).toBeTruthy();
    expect(within(dialogo).getByText('Descartar "Torso" y empezar "Piernas"')).toBeTruthy();
    expect((await enCurso()).titulo).toBe("Torso");
    await fireEvent.press(within(dialogo).getByText('Retomar "Torso"'));
    expect(await screen.findByTestId("sesion")).toBeTruthy();
    expect(screen.getByTestId("titulo-sesion")).toHaveTextContent("Torso");
  });

  it("descartar la que está en curso y empezar la nueva", async () => {
    const base = await prepararBase();
    await sesionLocal.empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    await abrir("/rutinas/r-piernas", base);
    await waitFor(() => expect(screen.getByTestId("empezar-rutina")).toBeEnabled());
    await fireEvent.press(screen.getByTestId("empezar-rutina"));
    await fireEvent.press(await screen.findByText('Descartar "Torso" y empezar "Piernas"'));
    expect(await screen.findByTestId("sesion")).toBeTruthy();
    await enLaBase(async () => expect((await enCurso()).titulo).toBe("Piernas"));
    await waitFor(() => expect(screen.getByTestId("titulo-sesion")).toHaveTextContent("Piernas"));
    expect(screen.queryByTestId("dialogo-en-curso")).toBeNull();
  });

  it("Volver a la sesión desde otra pestaña con la barra de sesión en curso", async () => {
    const base = await prepararBase();
    await sesionLocal.empezar(ctx, { titulo: "Torso", ejercicios: [banca] });
    await abrir("/inicio", base);
    const barra = await screen.findByTestId("barra-sesion-en-curso");
    expect(within(barra).getByText("Torso")).toBeTruthy();
    await fireEvent.press(barra);
    expect(await screen.findByTestId("sesion")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("minimizar"));
    await waitFor(() => expect(screen.queryByTestId("sesion")).toBeNull());
    await fireEvent.press(screen.getByTestId("pestana-nutricion"));
    await fireEvent.press(await screen.findByTestId("barra-sesion-en-curso"));
    expect(await screen.findByTestId("sesion")).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// 5.2 Tabla de series
// ---------------------------------------------------------------------------

describe("Requirement: Tabla de series y valores precargados", () => {
  it("un toque en el check registra la serie precargada con sus valores", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    await enLaBase(async () => expect((await series())[0]).toMatchObject({ completada: true, pesoKg: 40, reps: 10 }));
  });

  it("Ejercicio con historia: Anterior y precarga con lo de la última vez", async () => {
    const base = await prepararBase();
    await base.transaccion((tx) =>
      guardarAnterior(tx, ctx, ID.sentadilla, "e0000000-0000-4000-8000-000000000001", "2026-12-01T10:00:00.000Z", [
        { numero: 1, tipoSerie: "normal", pesoKg: 60, reps: 8, duracionS: null, distanciaM: null, rpe: null, rir: null },
      ]),
    );
    await sesionLocal.empezar(ctx, { titulo: "Piernas", ejercicios: [sentadilla] });
    await abrir("/sesion", base);
    const [s1, s2] = await series();
    expect(await screen.findByTestId(`anterior-${s1!.id}`)).toHaveTextContent("60 kg × 8");
    expect(screen.getByTestId(`anterior-${s2!.id}`)).toHaveTextContent("—");
    expect(screen.getByTestId(`celda-${s1!.id}-pesoKg`).props.value).toBe("60");
  });

  it("Columnas de cada tipo: la cinta tiene km y tiempo, sin kg ni reps", async () => {
    await conSesion({ titulo: "Cardio", ejercicios: [{ ejercicioId: ID.cinta, tipoEjercicio: "distancia_duracion", seriesObjetivo: 1 }] });
    const tarjeta = screen.getByTestId(`tarjeta-${(await enCurso()).ejercicios[0]!.id}`);
    expect(within(tarjeta).getByText("Km")).toBeTruthy();
    expect(within(tarjeta).getByText("Tiempo")).toBeTruthy();
    expect(within(tarjeta).queryByText("Reps")).toBeNull();
    expect(within(tarjeta).queryByText("kg")).toBeNull();
  });

  it("Peso en libras: se escribe 100 y se guarda 45,36 kg", async () => {
    mockContexto.unidad = "lb";
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    const celda = screen.getByTestId(`celda-${s1!.id}-pesoKg`);
    await fireEvent(celda, "focus");
    await fireEvent.changeText(celda, "100");
    await fireEvent(celda, "blur");
    await enLaBase(async () => expect((await series())[0]!.pesoKg).toBeCloseTo(45.359237, 5));
    await waitFor(() => expect(screen.getByTestId(`celda-${s1!.id}-pesoKg`).props.value).toBe("100"));
  });

  it("un valor fuera de rango no se guarda y dice por qué", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    const celda = screen.getByTestId(`celda-${s1!.id}-reps`);
    await fireEvent.changeText(celda, "0");
    await fireEvent(celda, "blur");
    expect(await screen.findByText("Serie 1: las repeticiones van de 1 a 999. Se dejó el valor anterior.")).toBeTruthy();
    expect((await series())[0]!.reps).toBe(10);
    expect(screen.getByTestId(`celda-${s1!.id}-reps`).props.value).toBe("10");
  });
});

// ---------------------------------------------------------------------------
// 5.3 Series
// ---------------------------------------------------------------------------

describe("Requirement: Edición de series", () => {
  it("Serie de calentamiento: las normales quedan numeradas 1 y 2", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1, s2, s3] = await series();
    await fireEvent.press(screen.getByTestId(`numero-${s1!.id}`));
    const hoja = await screen.findByTestId("hoja-serie");
    await fireEvent.press(within(hoja).getByLabelText("Calentamiento"));
    await waitFor(() => expect(screen.getByTestId(`numero-${s1!.id}`)).toHaveTextContent("C"));
    expect(screen.getByTestId(`numero-${s2!.id}`)).toHaveTextContent("1");
    expect(screen.getByTestId(`numero-${s3!.id}`)).toHaveTextContent("2");
  });

  it("RPE y después RIR: elegir uno borra el otro", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`numero-${s1!.id}`));
    const hoja = await screen.findByTestId("hoja-serie");
    await fireEvent.press(within(hoja).getByLabelText("RPE 8"));
    await enLaBase(async () => expect((await series())[0]!.rpe).toBe(8));
    expect(within(hoja).getByTestId("ayuda-esfuerzo")).toHaveTextContent("RPE 8: te quedaban unas 2 repeticiones.", { exact: false });
    await fireEvent.press(within(screen.getByTestId("hoja-serie")).getByLabelText("RIR"));
    await fireEvent.press(await within(screen.getByTestId("hoja-serie")).findByLabelText("RIR 2"));
    await enLaBase(async () => expect((await series())[0]).toMatchObject({ rir: 2, rpe: null }));
  });

  it("Agregar una serie: aparece precargada con la última", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const id = (await enCurso()).ejercicios[0]!.id;
    await fireEvent.press(screen.getByTestId(`agregar-serie-${id}`));
    await enLaBase(async () => expect(await series()).toHaveLength(4));
    expect((await series())[3]).toMatchObject({ pesoKg: 40, reps: 10, tipoSerie: "normal" });
  });

  it("quitar una serie desde sus opciones", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`numero-${s1!.id}`));
    await fireEvent.press(within(await screen.findByTestId("hoja-serie")).getByTestId("quitar-serie"));
    await enLaBase(async () => expect(await series()).toHaveLength(2));
  });
});

// ---------------------------------------------------------------------------
// 5.4 Ejercicios
// ---------------------------------------------------------------------------

describe("Requirement: Edición de ejercicios", () => {
  it("Reemplazar un ejercicio: queda en su lugar con el ejercicio nuevo", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [sentadilla, banca] });
    const segundo = (await enCurso()).ejercicios[1]!;
    await fireEvent.press(screen.getByTestId(`opciones-${segundo.id}`));
    await fireEvent.press(within(await screen.findByTestId("hoja-ejercicio")).getByTestId("opcion-reemplazar"));
    await fireEvent.press(await screen.findByText("Press con mancuernas"));
    await fireEvent.press(screen.getByTestId("agregar-elegidos"));
    await enLaBase(async () => expect((await enCurso()).ejercicios[1]).toMatchObject({ id: segundo.id, ejercicioId: ID.mancuernas, orden: 2, descansoS: 120 }));
    expect((await enCurso()).ejercicios[1]!.series).toHaveLength(3);
  });

  it("Agregar un ejercicio sin conexión desde los guardados en el teléfono", async () => {
    mockEjercicios.buscarEjercicios.mockRejectedValue(new libEjercicios.ErrorEjercicio("SIN_CONEXION"));
    await conSesion({ titulo: "Libre", ejercicios: [] });
    await fireEvent.press(screen.getByTestId("agregar-ejercicio"));
    expect(await screen.findByTestId("sin-conexion-guardados")).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("buscar-ejercicio"), "domin");
    await fireEvent.press(await screen.findByTestId(`guardado-${ID.dominadas}`));
    expect(screen.queryByTestId(`guardado-${ID.banca}`)).toBeNull();
    await fireEvent.press(screen.getByTestId("agregar-elegidos"));
    await enLaBase(async () => expect((await enCurso()).ejercicios.map((e) => e.ejercicioId)).toEqual([ID.dominadas]));
    expect(await screen.findByText("Dominadas")).toBeTruthy();
  });

  it("quitar un ejercicio con series marcadas pide confirmación", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca, sentadilla] });
    const primero = (await enCurso()).ejercicios[0]!;
    await fireEvent.press(screen.getByTestId(`check-${primero.series[0]!.id}`));
    await waitFor(() => expect(screen.getByTestId(`check-${primero.series[0]!.id}`)).toBeChecked());
    await fireEvent.press(screen.getByTestId(`opciones-${primero.id}`));
    await fireEvent.press(within(await screen.findByTestId("hoja-ejercicio")).getByTestId("opcion-quitar"));
    await fireEvent.press(within(await screen.findByTestId("dialogo-quitar")).getByTestId("confirmar-quitar"));
    await enLaBase(async () => expect((await enCurso()).ejercicios.map((e) => e.ejercicioId)).toEqual([ID.sentadilla]));
  });
});

// ---------------------------------------------------------------------------
// 5.5 Descanso
// ---------------------------------------------------------------------------

describe("Requirement: Temporizador de descanso", () => {
  it("Descanso al marcar: cuenta desde 2:00 y programa el aviso", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    expect(await screen.findByTestId("barra-descanso")).toBeTruthy();
    expect(screen.getByTestId("cuenta-regresiva")).toHaveTextContent(/^(2:00|1:59)$/);
    expect(notificaciones.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ trigger: expect.objectContaining({ seconds: 120 }) }));
  });

  it("Ejercicio sin descanso: marcar no arranca ninguno", async () => {
    await conSesion({ titulo: "Libre", ejercicios: [sentadilla] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    await enLaBase(async () => expect((await series())[0]!.completada).toBe(true));
    expect(screen.queryByTestId("barra-descanso")).toBeNull();
    expect(notificaciones.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("±15 s, desmarcar la serie lo cancela", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    await screen.findByTestId("barra-descanso");
    await fireEvent.press(screen.getByLabelText("Sumar 15 segundos"));
    await waitFor(() => expect(screen.getByTestId("cuenta-regresiva")).toHaveTextContent(/^2:1[45]$/));
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    await waitFor(() => expect(screen.queryByTestId("barra-descanso")).toBeNull());
    expect(notificaciones.cancelScheduledNotificationAsync).toHaveBeenCalled();
  });

  it("Saltar el descanso: desaparece y se cancela el aviso", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    await screen.findByTestId("barra-descanso");
    await fireEvent.press(screen.getByLabelText("Saltar"));
    await waitFor(() => expect(screen.queryByTestId("barra-descanso")).toBeNull());
    expect(notificaciones.cancelScheduledNotificationAsync).toHaveBeenCalledWith("aviso-1");
  });

  it("Superserie: arranca solo con el último ejercicio del grupo", async () => {
    await conSesion({
      titulo: "Brazos",
      ejercicios: [
        { ejercicioId: ID.curl, tipoEjercicio: "peso_reps", seriesObjetivo: 1, grupoSuperserie: 1, descansoS: 90 },
        { ejercicioId: ID.plancha, tipoEjercicio: "duracion", seriesObjetivo: 1, grupoSuperserie: 1, descansoS: 60 },
      ],
    });
    expect(screen.getByTestId("superserie")).toBeTruthy();
    const e = await enCurso();
    await fireEvent.press(screen.getByTestId(`check-${e.ejercicios[0]!.series[0]!.id}`));
    await enLaBase(async () => expect((await series(0))[0]!.completada).toBe(true));
    expect(screen.queryByTestId("barra-descanso")).toBeNull();
    await fireEvent.press(screen.getByTestId(`check-${e.ejercicios[1]!.series[0]!.id}`));
    expect(await screen.findByTestId("barra-descanso")).toBeTruthy();
    expect(screen.getByTestId("cuenta-regresiva")).toHaveTextContent(/^(1:00|0:59)$/);
  });
});

describe("Requirement: Descanso a mano", () => {
  it("Elegir un descanso de 3 minutos con el botón", async () => {
    await conSesion({ titulo: "Libre", ejercicios: [sentadilla] });
    await fireEvent.press(screen.getByTestId("boton-descanso"));
    const hoja = await screen.findByTestId("hoja-elegir-descanso");
    await fireEvent.press(within(hoja).getByLabelText("3:00"));
    await fireEvent.press(within(hoja).getByTestId("empezar-descanso"));
    expect(await screen.findByTestId("barra-descanso")).toBeTruthy();
    expect(screen.getByTestId("cuenta-regresiva")).toHaveTextContent(/^(3:00|2:59)$/);
  });

  it("Descanso a medida: 1:45", async () => {
    await conSesion({ titulo: "Libre", ejercicios: [sentadilla] });
    await fireEvent.press(screen.getByTestId("boton-descanso"));
    const hoja = await screen.findByTestId("hoja-elegir-descanso");
    await fireEvent.changeText(within(hoja).getByTestId("descanso-a-medida"), "1:45");
    expect(within(hoja).getByText("Empezar 1:45")).toBeTruthy();
    await fireEvent.press(within(hoja).getByTestId("empezar-descanso"));
    expect(await screen.findByTestId("cuenta-regresiva")).toHaveTextContent(/^(1:45|1:44)$/);
  });

  it("Definir el descanso de un ejercicio y que arranque al marcar", async () => {
    await conSesion({ titulo: "Libre", ejercicios: [sentadilla] });
    const e = (await enCurso()).ejercicios[0]!;
    expect(screen.getByTestId(`descanso-${e.id}`)).toHaveTextContent("Sin descanso");
    await fireEvent.press(screen.getByTestId(`opciones-${e.id}`));
    await fireEvent.press(within(await screen.findByTestId("hoja-ejercicio")).getByTestId("opcion-descanso"));
    const hoja = await screen.findByTestId("hoja-descanso-ejercicio");
    await fireEvent.press(within(hoja).getByLabelText("2:00"));
    await fireEvent.press(within(hoja).getByTestId("guardar-descanso"));
    await waitFor(() => expect(screen.getByTestId(`descanso-${e.id}`)).toHaveTextContent("2:00"));
    await fireEvent.press(screen.getByTestId(`check-${e.series[0]!.id}`));
    expect(await screen.findByTestId("cuenta-regresiva")).toHaveTextContent(/^(2:00|1:59)$/);
  });

  it("sin permiso de notificaciones cuenta igual y avisa una vez", async () => {
    notificaciones.getPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    expect(await screen.findByTestId("barra-descanso")).toBeTruthy();
    expect(await screen.findByText("Las notificaciones están desactivadas")).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// 5.6 Terminar y descartar
// ---------------------------------------------------------------------------

describe("Requirement: Terminar la sesión", () => {
  it("Terminar con series sin marcar: las cuenta y las guarda como no hechas", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    await waitFor(() => expect(screen.getByTestId(`check-${s1!.id}`)).toBeChecked());
    await fireEvent.press(screen.getByTestId("terminar"));
    const dialogo = await screen.findByTestId("dialogo-terminar");
    expect(within(dialogo).getByText(/Quedan 2 sin marcar/)).toBeTruthy();
    await fireEvent.press(within(dialogo).getByTestId("confirmar-terminar"));
    expect(await screen.findByTestId("resumen")).toBeTruthy();
    expect(await sesionLocal.sesionEnCurso(ctx)).toBeNull();
    const filas = await ctx.base.consultar("select estado from entrenamiento_local");
    expect(filas).toEqual([{ estado: "pendiente" }]);
    const marcadas = await ctx.base.consultar("select completada from serie_local order by numero");
    expect(marcadas.map((f) => f.completada)).toEqual([1, 0, 0]);
    expect(screen.queryByTestId("barra-sesion-en-curso")).toBeNull();
  });

  it("Terminar sin nada marcado: no la termina y ofrece seguir o descartar", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    await fireEvent.press(screen.getByTestId("terminar"));
    const dialogo = await screen.findByTestId("dialogo-nada-marcado");
    expect(within(dialogo).getByText("Todavía no marcaste ninguna serie")).toBeTruthy();
    await fireEvent.press(within(dialogo).getByText("Seguir entrenando"));
    expect((await enCurso()).estado).toBe("en_curso");
  });
});

describe("Requirement: Descartar la sesión", () => {
  it("Descartar con confirmación: la sesión desaparece y se cancela el descanso", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    const [s1] = await series();
    await fireEvent.press(screen.getByTestId(`check-${s1!.id}`));
    await screen.findByTestId("barra-descanso");
    await fireEvent.press(screen.getByTestId("descartar"));
    const dialogo = await screen.findByTestId("dialogo-descartar");
    expect(within(dialogo).getByText("Se borran las series que marcaste (1). No se puede deshacer.")).toBeTruthy();
    await fireEvent.press(within(dialogo).getByTestId("confirmar-descartar"));
    await enLaBase(async () => expect(await sesionLocal.sesionEnCurso(ctx)).toBeNull());
    expect(notificaciones.cancelScheduledNotificationAsync).toHaveBeenCalledWith("aviso-1");
    await waitFor(() => expect(screen.queryByTestId("barra-sesion-en-curso")).toBeNull());
  });

  it("Arrepentirse de descartar: la sesión sigue igual", async () => {
    await conSesion({ titulo: "Torso", ejercicios: [banca] });
    await fireEvent.press(screen.getByTestId("descartar"));
    await fireEvent.press(within(await screen.findByTestId("dialogo-descartar")).getByText("Cancelar"));
    expect((await enCurso()).titulo).toBe("Torso");
  });
});

// ---------------------------------------------------------------------------
// 5.8 Detalle de rutina sin conexión (D11)
// ---------------------------------------------------------------------------

describe("Requirement: Detalle de la rutina sin conexión", () => {
  it("muestra la versión guardada con un aviso y se puede empezar", async () => {
    mockRutinas.obtenerRutina.mockRejectedValue(new lib.ErrorRutina("SIN_CONEXION"));
    const base = await prepararBase();
    await guardarRutina(ctx, TORSO);
    await abrir("/rutinas/r-torso", base);
    expect(await screen.findByTestId("rutina-guardada")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("empezar-rutina")).toBeEnabled());
    await fireEvent.press(screen.getByTestId("empezar-rutina"));
    expect(await screen.findByTestId("sesion")).toBeTruthy();
    expect((await enCurso()).rutinaId).toBe("r-torso");
  });

  it("una rutina nunca abierta pide conexión", async () => {
    mockRutinas.obtenerRutina.mockRejectedValue(new lib.ErrorRutina("SIN_CONEXION"));
    const base = await prepararBase();
    await abrir("/rutinas/r-piernas", base);
    expect(await screen.findByText("Necesitás conexión")).toBeTruthy();
  });
});

// renderRouter trabaja con timers falsos y React programa su trabajo con ellos: si una prueba termina
// con algo pendiente y el reloj se reinicia, el planificador queda esperando un timer que ya no existe
// y las pruebas siguientes no vuelven a pintar. Se corre lo pendiente antes de desmontar.
afterEach(async () => {
  await act(async () => {
    jest.runOnlyPendingTimers();
  });
});

// ---------------------------------------------------------------------------
// C-17 Resumen al terminar
// ---------------------------------------------------------------------------

type Ajuste = (e: Awaited<ReturnType<typeof enCurso>>) => Promise<void>;

/** Arma la sesión en la base, la abre, la termina desde la pantalla y espera el resumen. */
async function terminarCon(plan: sesionLocal.Empezar, ajustar: Ajuste) {
  const base = await prepararBase();
  await sesionLocal.empezar(ctx, plan);
  await ajustar(await enCurso());
  const id = (await enCurso()).id;
  await abrir("/sesion", base);
  await fireEvent.press(await screen.findByTestId("terminar"));
  await fireEvent.press(within(await screen.findByTestId("dialogo-terminar")).getByTestId("confirmar-terminar"));
  expect(await screen.findByTestId("resumen")).toBeTruthy();
  return id;
}

/** Marca las primeras `n` series de cada ejercicio. */
const marcarPrimeras = (n: number): Ajuste => async (e) => {
  for (const ej of e.ejercicios) for (const s of ej.series.slice(0, n)) await sesionLocal.marcarSerie(ctx, s.id, true);
};

const fila = async (id: string) => (await ctx.base.consultar("select titulo, visible_entrenador, foto_local from entrenamiento_local where id = ?", [id]))[0]!;

describe("Requirement: Resumen al terminar / Qué cuenta en el resumen", () => {
  it("Resumen sin conexión: duración, volumen, series y músculos", async () => {
    await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(2));
    expect(screen.getByTestId("estado-guardado")).toHaveTextContent(/Guardado en el teléfono/);
    expect(screen.getByTestId("metrica-volumen")).toHaveTextContent(/800 kg$/);
    expect(screen.getByTestId("metrica-series")).toHaveTextContent(/\D2$/);
    expect(screen.getByTestId("metrica-duracion")).toHaveTextContent(/\d+ min/);
    expect(screen.getByTestId("musculo-pecho")).toHaveTextContent(/\D2$/);
    expect(screen.getByTestId("musculo-triceps")).toHaveTextContent(/\D1$/);
    expect(screen.getByText(/Los récords se calculan al sincronizar/)).toBeTruthy();
  });

  it("Calentamiento y series sin marcar no cuentan", async () => {
    const seis = { ...banca, seriesObjetivo: 6 };
    await terminarCon({ titulo: "Torso", ejercicios: [seis] }, async (e) => {
      const s = e.ejercicios[0]!.series;
      for (const [i, serie] of s.entries()) {
        const calentamiento = i < 2;
        await sesionLocal.editarSerie(ctx, serie.id, calentamiento ? { tipoSerie: "calentamiento", pesoKg: 40, reps: 10 } : { pesoKg: 80, reps: 8 });
        if (i < 5) await sesionLocal.marcarSerie(ctx, serie.id, true);
      }
    });
    expect(screen.getByTestId("metrica-volumen")).toHaveTextContent(/1.920 kg$/);
    expect(screen.getByTestId("metrica-series")).toHaveTextContent(/\D3$/);
  });

  it("Volumen en libras, sin cambiar lo guardado", async () => {
    mockContexto.unidad = "lb";
    await terminarCon({ titulo: "Torso", ejercicios: [{ ...banca, seriesObjetivo: 3, pesoObjetivoKg: 80, repsObjetivo: 8 }] }, marcarPrimeras(3));
    expect(screen.getByTestId("metrica-volumen")).toHaveTextContent(/4.233 lb$/);
  });

  it("Series con peso corporal sin peso registrado: no suman y se aclara", async () => {
    const dominadas: sesionLocal.EjercicioParaEmpezar = { ejercicioId: ID.dominadas, tipoEjercicio: "reps_peso_corporal", seriesObjetivo: 3, repsObjetivo: 8 };
    await terminarCon({ titulo: "Espalda", ejercicios: [dominadas, banca] }, marcarPrimeras(3));
    expect(screen.getByTestId("metrica-volumen")).toHaveTextContent(/1.200 kg$/);
    expect(screen.getByText("Las series con peso corporal (3) no suman volumen hasta que registres tu peso corporal.")).toBeTruthy();
  });
});

describe("Requirement: Título y foto del entrenamiento", () => {
  it("Cambiar el título: se guarda al terminar de escribir", async () => {
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    const campo = screen.getByTestId("titulo-resumen");
    await fireEvent.changeText(campo, "Piernas pesado");
    await fireEvent(screen.getByTestId("titulo-resumen"), "endEditing");
    await enLaBase(async () => expect((await fila(id)).titulo).toBe("Piernas pesado"));
  });

  it("Foto sin conexión: se ve en el resumen y queda pendiente de subir", async () => {
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    await fireEvent.press(screen.getByTestId("agregar-foto"));
    await fireEvent.press(await screen.findByText("Elegir de la galería"));
    await enLaBase(async () => expect((await fila(id)).foto_local).toBe("file:///galeria/foto.jpg"));
    expect(await screen.findByTestId("foto-pendiente")).toBeTruthy();
  });

  it("Quitar la foto", async () => {
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    await fireEvent.press(screen.getByTestId("agregar-foto"));
    await fireEvent.press(await screen.findByText("Sacar una foto"));
    await enLaBase(async () => expect((await fila(id)).foto_local).toBe("file:///camara/foto.jpg"));
    await fireEvent.press(await screen.findByTestId("quitar-foto"));
    await enLaBase(async () => expect((await fila(id)).foto_local).toBeNull());
  });
});

describe("Requirement: Visibilidad para el entrenador", () => {
  it("Privado por defecto con el consentimiento y sin la preferencia", async () => {
    mockContexto.compartir = true;
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    const control = screen.getByTestId("visible-entrenador");
    expect(control.props.value).toBe(false);
    expect(control.props.disabled).toBe(false);
    expect((await fila(id)).visible_entrenador).toBe(0);
  });

  it("Visible por la preferencia (también al terminar, en la base)", async () => {
    mockContexto.compartir = true;
    mockContexto.entrenosVisibles = true;
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    expect(screen.getByTestId("visible-entrenador").props.value).toBe(true);
    expect(screen.getByText("Empezó visible porque así lo elegiste en Privacidad.")).toBeTruthy();
    expect((await fila(id)).visible_entrenador).toBe(1);
  });

  it("Sin consentimiento: no se activa, explica y lleva a Privacidad", async () => {
    mockContexto.entrenosVisibles = true;
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    const control = screen.getByTestId("visible-entrenador");
    expect(control.props.disabled).toBe(true);
    expect(control.props.value).toBe(false);
    expect((await fila(id)).visible_entrenador).toBe(0);
    expect(screen.getByText(/primero activá "Compartir con mi entrenador" en Privacidad/)).toBeTruthy();
    await fireEvent.press(screen.getByText("Ir a Privacidad"));
    await waitFor(() => expect(screen).toHavePathname("/privacidad"));
  });

  it("Consentimientos sin cargar: privado", async () => {
    mockContexto.compartir = true;
    mockContexto.entrenosVisibles = true;
    mockContexto.consentimientosCargados = false;
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    expect((await fila(id)).visible_entrenador).toBe(0);
  });

  it("Cambiar la visibilidad en el resumen", async () => {
    mockContexto.compartir = true;
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    await fireEvent(screen.getByTestId("visible-entrenador"), "valueChange", true);
    await enLaBase(async () => expect((await fila(id)).visible_entrenador).toBe(1));
  });
});

describe("Requirement: Salir del resumen", () => {
  it("Listo: vuelve y la barra de sesión en curso ya no se ve", async () => {
    await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    await fireEvent.press(screen.getByTestId("listo-resumen"));
    await waitFor(() => expect(screen.queryByTestId("resumen")).toBeNull());
    expect(screen.queryByTestId("barra-sesion-en-curso")).toBeNull();
  });

  it("Un entrenamiento que ya no está en el teléfono: vuelve al inicio en vez de quedarse cargando", async () => {
    const base = await prepararBase();
    await abrir("/sesion/resumen?id=no-existe", base);
    await waitFor(() => expect(screen).toHavePathname("/inicio"));
  });
});

describe("Requirement: Récords nuevos confirmados por el servidor / Celebración", () => {
  /** Vuelve la conexión con el resumen abierto: el servidor confirma `records`. */
  async function volverLaRed(id: string, records: { ejercicioId: string; tipoRecord: string; valor: number; serieId: string }[]) {
    servidor.records.set(id, records);
    mockContexto.red = true;
    await act(async () => {
      mockContexto.alCambiarRed?.(true);
    });
    await enLaBase(async () => expect((await sesionLocal.leerEntrenamiento(ctx, id)).estado).toBe("sincronizado"));
  }

  it("Récord confirmado al sincronizar con el resumen abierto, celebrado una vez", async () => {
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    const serieId = (await sesionLocal.leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!.id;
    await volverLaRed(id, [{ ejercicioId: ID.banca, tipoRecord: "mayor_peso", valor: 40, serieId }]);
    expect(await screen.findByText("¡Superaste tus marcas!")).toBeTruthy();
    expect(screen.getByTestId(`record-${ID.banca}-mayor_peso`)).toHaveTextContent(/Press de banca.*Mayor peso.*40 kg/);
    expect(screen.getByTestId("metrica-records")).toHaveTextContent(/\D1$/);
    await waitFor(() => expect(jest.mocked(Haptics.notificationAsync)).toHaveBeenCalledTimes(1));
  });

  it("C-41: el logro nuevo se muestra en el resumen y queda visto una sola vez", async () => {
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    servidor.logros.set(id, ["primer_entrenamiento", "uno_que_esta_version_no_conoce"]);
    await volverLaRed(id, []);
    expect(await screen.findByTestId("logros-resumen")).toBeTruthy();
    expect(screen.getByText("Primer entrenamiento")).toBeTruthy();
    expect(screen.getByText("Arrancaste. Ya está el primero.")).toBeTruthy();
    await waitFor(() => expect(mockVistos).toEqual([{ p_gimnasio: CADENA, p_claves: ["primer_entrenamiento"] }]));
  });

  it("Sin récords: lo dice", async () => {
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    await volverLaRed(id, []);
    expect(await screen.findByText(/Esta vez no hubo récords/)).toBeTruthy();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });

  it("Reducir movimiento: el récord se destaca sin animación", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
    const id = await terminarCon({ titulo: "Torso", ejercicios: [banca] }, marcarPrimeras(1));
    const serieId = (await sesionLocal.leerEntrenamiento(ctx, id)).ejercicios[0]!.series[0]!.id;
    await volverLaRed(id, [{ ejercicioId: ID.banca, tipoRecord: "mayor_peso", valor: 40, serieId }]);
    expect(await screen.findByTestId("records-sin-movimiento")).toBeTruthy();
  });
});
