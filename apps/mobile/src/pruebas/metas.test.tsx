import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Nutricion from "@/app/(tabs)/nutricion";
import LayoutNutricion from "@/app/nutricion/_layout";
import PantallaMetas from "@/app/nutricion/metas";
import Objetivos from "@/app/nutricion/objetivos";
import { hoyIso } from "@/lib/fecha";
import { calcularMetasDelCuestionario } from "@/lib/formulario-metas";
import * as libMetas from "@/lib/metas";
import type { MetaDeLaApp, PerfilParaMetas } from "@/lib/metas";

// Objetivos y metas de nutrición (C-22) con el router real. La red (lib/metas) y el teléfono
// (entrenamientos locales) se reemplazan por dobles; la lógica de lib/ y @app/shared es la real.

const mockDatos: {
  unidad: "kg" | "lb";
  metas: MetaDeLaApp[];
  perfil: PerfilParaMetas;
  entrenamientosHoy: { inicio: string }[];
  deficitHabilitado: boolean;
} = { unidad: "kg", metas: [], perfil: { sexo: null, fechaNacimiento: null, alturaCm: null }, entrenamientosHoy: [], deficitHabilitado: false };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/lib/metas", () => ({
  ...jest.requireActual<typeof import("@/lib/metas")>("@/lib/metas"),
  traerMetas: jest.fn(async () => mockDatos.metas),
  traerPerfilParaMetas: jest.fn(async () => mockDatos.perfil),
  guardarMetas: jest.fn(async () => ({ ok: true })),
}));
jest.mock("@/lib/profesionales", () => ({
  ...jest.requireActual<typeof import("@/lib/profesionales")>("@/lib/profesionales"),
  deficitMenorHabilitado: jest.fn(async () => mockDatos.deficitHabilitado),
}));
jest.mock("@/lib/diario", () => ({
  ...jest.requireActual<typeof import("@/lib/diario")>("@/lib/diario"),
  traerDia: jest.fn(async () => []),
  traerAgua: jest.fn(async () => ({ totalMl: 0, ultimaId: null })),
}));
jest.mock("@/estado/offline", () => ({
  CLAVE_OFFLINE: "offline",
  useOffline: () => ({ ctx: { usuarioId: "yo", gimnasioId: "norte", base: { transaccion: (fn: (tx: unknown) => unknown) => fn({}) } } }),
}));
jest.mock("@/offline/progreso-local", () => ({
  entrenamientosLocales: async () => ({ entrenamientos: mockDatos.entrenamientosHoy, borrados: [] }),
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

const guardar = () => jest.mocked(libMetas.guardarMetas);

const meta = (tipoDia: MetaDeLaApp["tipoDia"], kcal: number, extra: Partial<MetaDeLaApp> = {}): MetaDeLaApp => ({
  vigenteDesde: "2026-01-01",
  tipoDia,
  kcal,
  proteinasG: 120,
  carbohidratosG: 250,
  grasasG: 56,
  aguaMl: null,
  objetivo: "mantener",
  origen: "calculada",
  parametros: { version: 1, sexo: "femenino", edad: 25, pesoKg: 60, alturaCm: 165, nivelActividad: "ligero" },
  ...extra,
});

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
      "(tabs)/nutricion": Nutricion,
      "nutricion/_layout": LayoutNutricion,
      "nutricion/objetivos": Objetivos,
      "nutricion/metas": PantallaMetas,
    },
    { initialUrl: url },
  );

const tipear = async (testID: string, texto: string) => {
  await fireEvent.changeText(screen.getByTestId(testID), texto);
};
const valor = (testID: string) => screen.getByTestId(testID).props.value as string;

beforeEach(() => {
  jest.clearAllMocks();
  mockDatos.unidad = "kg";
  mockDatos.metas = [];
  mockDatos.perfil = { sexo: "femenino", fechaNacimiento: "2001-03-15", alturaCm: 165 };
  mockDatos.entrenamientosHoy = [];
  mockDatos.deficitHabilitado = false;
});

describe("Requirement: Acceso a configurar los objetivos", () => {
  it("con el consentimiento y sin metas, el botón abre el cuestionario", async () => {
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByRole("button", { name: "Configurar mis objetivos" }));
    expect(await screen.findByText("Tus datos")).toBeTruthy();
  });
});

describe("Requirement: Cuestionario inicial", () => {
  it("toma los datos del perfil, calcula y guarda una meta para todos los días", async () => {
    await abrir("/nutricion/objetivos");
    expect(await screen.findByText("Viene de tu perfil.")).toBeTruthy();
    expect(valor("campo-fecha")).toBe("15/03/2001");
    expect(valor("campo-altura")).toBe("165");
    await tipear("campo-peso", "60");
    await fireEvent.press(screen.getByTestId("siguiente"));
    expect(screen.getByText("¿Cuánto te movés?")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("siguiente"));
    expect(screen.getByText("¿Qué querés lograr?")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("ver-metas"));

    const esperado = calcularMetasDelCuestionario(
      { sexo: "femenino", fechaNacimiento: "2001-03-15", alturaCm: 165, pesoKg: 60 },
      "ligero",
      "mantener",
      hoyIso(),
    )!;
    expect(valor("campo-kcal")).toBe(String(esperado.metas.kcal));
    expect(valor("campo-proteinas")).toBe(String(esperado.metas.proteinasG));
    expect(screen.getByText(/valores de referencia/)).toBeTruthy();

    await fireEvent.press(screen.getByTestId("guardar-metas"));
    await waitFor(() => expect(guardar()).toHaveBeenCalledTimes(1));
    const [, , config, perfil] = guardar().mock.calls[0]!;
    expect(config).toEqual({
      objetivo: "mantener",
      origen: "calculada",
      parametros: esperado.parametros,
      metas: [{ tipoDia: "todos", ...esperado.metas, aguaMl: null }],
    });
    expect(perfil).toEqual({ sexo: "femenino", alturaCm: 165, fechaNacimiento: "2001-03-15" });
    await waitFor(() => expect(screen).toHavePathname("/nutricion"));
  });

  it("sin fecha en el perfil la pide y marca la altura fuera de rango", async () => {
    mockDatos.perfil = { sexo: null, fechaNacimiento: null, alturaCm: null };
    await abrir("/nutricion/objetivos");
    await screen.findByText("Tus datos");
    await tipear("campo-altura", "90");
    await tipear("campo-peso", "60");
    await fireEvent.press(screen.getByTestId("siguiente"));
    expect(screen.getByText("Necesitamos tu fecha de nacimiento para calcular tus metas.")).toBeTruthy();
    expect(screen.getByText("Entre 100 y 250 cm.")).toBeTruthy();
    expect(screen.getByText("Elegí una opción.")).toBeTruthy();
    expect(screen.queryByText("¿Cuánto te movés?")).toBeNull();
  });

  it("Requirement: Peso en la unidad del socio — en libras lo avisa y guarda kilos", async () => {
    mockDatos.unidad = "lb";
    await abrir("/nutricion/objetivos");
    expect(await screen.findByText("Usás libras.")).toBeTruthy();
    await tipear("campo-peso", "176");
    await fireEvent.press(screen.getByTestId("siguiente"));
    await fireEvent.press(screen.getByTestId("siguiente"));
    await fireEvent.press(screen.getByTestId("ver-metas"));
    await fireEvent.press(screen.getByTestId("guardar-metas"));
    await waitFor(() => expect(guardar()).toHaveBeenCalled());
    expect(guardar().mock.calls[0]![2].parametros?.pesoKg).toBe(79.8);
  });

  it("Requirement: Objetivo bajar grasa para menores — deshabilitado con el motivo", async () => {
    mockDatos.perfil = { sexo: "masculino", fechaNacimiento: "2012-05-01", alturaCm: 160 };
    await abrir("/nutricion/objetivos");
    await screen.findByText("Tus datos");
    await tipear("campo-peso", "50");
    await fireEvent.press(screen.getByTestId("siguiente"));
    await fireEvent.press(screen.getByTestId("siguiente"));
    expect(screen.getByText(/Solo lo puede habilitar un profesional de la salud/)).toBeTruthy();
    expect(screen.getByTestId("objetivo-bajar_grasa").props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe("Requirement: Aviso de salud visible (C-26)", () => {
  it("el paso 1 de los objetivos muestra el aviso, y los pasos siguientes no", async () => {
    await abrir("/nutricion/objetivos");
    expect(await screen.findByText(/no reemplaza la consulta con un médico/)).toBeTruthy();
    await tipear("campo-peso", "60");
    await fireEvent.press(screen.getByTestId("siguiente"));
    expect(screen.getByText("¿Cuánto te movés?")).toBeTruthy();
    expect(screen.queryByText(/no reemplaza la consulta con un médico/)).toBeNull();
  });
});

describe("Requirement: Resultado editable", () => {
  it("al editar avisa si los macros no suman la meta, deja guardar y queda como manual", async () => {
    mockDatos.metas = [meta("todos", 2000, { proteinasG: 120, carbohidratosG: 250, grasasG: 56 })];
    await abrir("/nutricion/metas");
    await screen.findByTestId("pantalla-metas");
    expect(screen.queryByTestId("aviso-macros")).toBeNull();
    await tipear("campo-carbohidratos", "150");
    expect(screen.getByTestId("aviso-macros")).toHaveTextContent(/Podés guardar igual/);
    expect(screen.getByTestId("suma-macros")).toHaveTextContent("1.584 kcal");
    await tipear("campo-agua", "2000");
    await fireEvent.press(screen.getByTestId("guardar-metas"));
    await waitFor(() => expect(guardar()).toHaveBeenCalled());
    const config = guardar().mock.calls[0]![2];
    expect(config.origen).toBe("manual");
    expect(config.metas).toEqual([{ tipoDia: "todos", kcal: 2000, proteinasG: 120, carbohidratosG: 150, grasasG: 56, aguaMl: 2000 }]);
  });

  it("Requirement: Límites de los valores editados — no guarda fuera de rango", async () => {
    mockDatos.metas = [meta("todos", 2000)];
    await abrir("/nutricion/metas");
    await screen.findByTestId("pantalla-metas");
    await tipear("campo-kcal", "300");
    await fireEvent.press(screen.getByTestId("guardar-metas"));
    expect(screen.getByText("Entre 500 y 10.000 kcal.")).toBeTruthy();
    expect(guardar()).not.toHaveBeenCalled();
  });

  it("Requirement: Metas distintas — el par arranca igual y se guarda sin la de todos los días", async () => {
    mockDatos.metas = [meta("todos", 2000)];
    await abrir("/nutricion/metas");
    await screen.findByTestId("pantalla-metas");
    await fireEvent(screen.getByTestId("metas-distintas"), "valueChange", true);
    await fireEvent.press(await screen.findByRole("radio", { name: "Días de descanso" }));
    expect(valor("campo-kcal")).toBe("2000");
    await tipear("campo-kcal", "1800");
    await fireEvent.press(screen.getByTestId("guardar-metas"));
    await waitFor(() => expect(guardar()).toHaveBeenCalled());
    expect(guardar().mock.calls[0]![2].metas.map((m) => [m.tipoDia, m.kcal])).toEqual([
      ["entreno", 2000],
      ["descanso", 1800],
    ]);
  });

  it("Requirement: Guardado de las metas — sin conexión avisa y conserva lo cargado", async () => {
    mockDatos.metas = [meta("todos", 2000)];
    guardar().mockResolvedValueOnce({ ok: false, codigo: "SIN_CONEXION", mensaje: libMetas.mensajeDeMetas("SIN_CONEXION") });
    await abrir("/nutricion/metas");
    await screen.findByTestId("pantalla-metas");
    await tipear("campo-kcal", "2100");
    await fireEvent.press(screen.getByTestId("guardar-metas"));
    expect(await screen.findByText("No pudimos guardar")).toBeTruthy();
    expect(screen.getByText(/Necesitás conexión/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy();
    expect(valor("campo-kcal")).toBe("2100");
  });
});

// C-23: la tarjeta "Tus metas de hoy" pasó a ser el resumen del diario ("Te quedan" contra la meta).
describe("Requirement: Metas de hoy en Nutrición", () => {
  it("con el par y un entrenamiento hoy usa la meta de entreno", async () => {
    mockDatos.metas = [meta("entreno", 2200), meta("descanso", 1900)];
    mockDatos.entrenamientosHoy = [{ inicio: new Date().toISOString() }];
    await abrir("/nutricion");
    expect(await screen.findByText("Día de entreno")).toBeTruthy();
    expect(screen.getByTestId("kcal-de-hoy")).toHaveTextContent(/de 2.200 kcal/);
    expect(screen.getByText(/de descanso \(1\.900 kcal\)/)).toBeTruthy();
  });

  it("sin entrenamiento es día de descanso", async () => {
    mockDatos.metas = [meta("entreno", 2200), meta("descanso", 1900)];
    await abrir("/nutricion");
    expect(await screen.findByText("Día de descanso")).toBeTruthy();
    expect(screen.getByTestId("kcal-de-hoy")).toHaveTextContent(/de 1.900 kcal/);
  });

  it("con una sola meta no muestra el tipo de día y Editar abre Tus metas", async () => {
    mockDatos.metas = [meta("todos", 2000, { aguaMl: 2000 })];
    await abrir("/nutricion");
    expect(await screen.findByTestId("metas-de-hoy")).toBeTruthy();
    expect(screen.queryByText("Día de entreno")).toBeNull();
    expect(screen.queryByText("Día de descanso")).toBeNull();
    expect(screen.getByText(/de 2.000 ml/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("editar-metas"));
    expect(await screen.findByTestId("pantalla-metas")).toBeTruthy();
  });
});

describe("C-33: metas de un profesional", () => {
  it("marca las metas que puso el profesional", async () => {
    mockDatos.metas = [meta("todos", 2100, { origen: "profesional" })];
    await abrir("/nutricion/metas");
    expect(await screen.findByTestId("aviso-metas-profesional")).toBeTruthy();
  });

  it("las metas calculadas no llevan ese aviso", async () => {
    mockDatos.metas = [meta("todos", 2100)];
    await abrir("/nutricion/metas");
    expect(await screen.findByTestId("pantalla-metas")).toBeTruthy();
    expect(screen.queryByTestId("aviso-metas-profesional")).toBeNull();
  });

  it("un menor con «bajar grasa» sin habilitación vigente recibe el aviso para elegir otro objetivo", async () => {
    mockDatos.perfil = { sexo: "femenino", fechaNacimiento: "2011-03-15", alturaCm: 160 };
    mockDatos.metas = [meta("todos", 1900, { objetivo: "bajar_grasa", origen: "profesional" })];
    await abrir("/nutricion/metas");
    expect(await screen.findByTestId("aviso-deficit-perdido")).toBeTruthy();
  });

  it("con la habilitación vigente no hay aviso", async () => {
    mockDatos.perfil = { sexo: "femenino", fechaNacimiento: "2011-03-15", alturaCm: 160 };
    mockDatos.deficitHabilitado = true;
    mockDatos.metas = [meta("todos", 1900, { objetivo: "bajar_grasa", origen: "profesional" })];
    await abrir("/nutricion/metas");
    expect(await screen.findByTestId("pantalla-metas")).toBeTruthy();
    expect(screen.queryByTestId("aviso-deficit-perdido")).toBeNull();
  });
});
