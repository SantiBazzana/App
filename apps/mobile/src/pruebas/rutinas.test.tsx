import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Entrenamiento from "@/app/(tabs)/entrenamiento";
import LayoutRutinas from "@/app/rutinas/_layout";
import DetalleRutina from "@/app/rutinas/[id]/index";
import EditarRutina from "@/app/rutinas/[id]/editar";
import ElegirEjercicios from "@/app/rutinas/elegir-ejercicios";
import Explorar from "@/app/rutinas/explorar";
import NuevaRutina from "@/app/rutinas/nueva";
import * as libEjercicios from "@/lib/ejercicios";
import type { Ejercicio } from "@/lib/ejercicios";
import * as lib from "@/lib/rutinas";
import type { DetalleRutina as Detalle, EjercicioEnRutina, ResumenRutina } from "@/lib/rutinas";

// Pantallas de rutinas (C-13) con el router real. El acceso a datos (lib/rutinas y lib/ejercicios,
// con sus propios tests) se reemplaza por dobles; la cadena, la sesión y las preferencias, por valores fijos.

const mockContexto: { servicio: "activo" | "suspendido"; unidad: "kg" | "lb" } = { servicio: "activo", unidad: "kg" };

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
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({
    preferencias: { unidadPeso: mockContexto.unidad, tema: "oscuro", escala: 1 },
    perfil: { nombre: "Santiago", apellido: null },
    cambiar: () => {},
  }),
}));
jest.mock("@/lib/rutinas", () => {
  const real = jest.requireActual<typeof import("@/lib/rutinas")>("@/lib/rutinas");
  return {
    ...real,
    listarRutinas: jest.fn(),
    listarCarpetas: jest.fn(),
    obtenerRutina: jest.fn(),
    guardarRutina: jest.fn(),
    copiarRutina: jest.fn(),
    borrarRutina: jest.fn(),
    moverACarpeta: jest.fn(),
    crearCarpeta: jest.fn(),
    renombrarCarpeta: jest.fn(),
    borrarCarpeta: jest.fn(),
  };
});
jest.mock("@/lib/ejercicios", () => {
  const real = jest.requireActual<typeof import("@/lib/ejercicios")>("@/lib/ejercicios");
  return { ...real, buscarEjercicios: jest.fn(), urlFirmada: jest.fn() };
});
const mockLib = jest.mocked(lib);
const mockEjercicios = jest.mocked(libEjercicios);

// ---------------------------------------------------------------------------
// Datos
// ---------------------------------------------------------------------------

const resumen = (id: string, nombre: string, extra: Partial<ResumenRutina> = {}): ResumenRutina => ({
  id,
  propietario: "socio",
  gimnasioId: "norte",
  autorId: "yo",
  autorNombre: null,
  esPlantilla: false,
  carpetaId: null,
  nombre,
  notas: null,
  orden: 0,
  origenRutinaId: null,
  asignada: false,
  asignadaEn: null,
  cantidadEjercicios: 4,
  resumen: ["Press de banca", "Jalón al pecho en polea"],
  ...extra,
});

const TORSO = resumen("r-torso", "Torso", { carpetaId: "c1", origenRutinaId: "r-general" });
const PIERNAS = resumen("r-piernas", "Mi rutina de piernas", { cantidadEjercicios: 2, resumen: ["Sentadilla con barra", "Remo con banda en casa"] });
const PLAN = resumen("r-plan", "Plan de Santiago · Semana 1", {
  propietario: "entrenador",
  autorId: "elena",
  autorNombre: "Elena E.",
  asignada: true,
  asignadaEn: "2026-12-01T00:00:00Z",
});
const GENERAL = resumen("r-general", "Torso/Pierna · Torso", { propietario: "plataforma", autorId: null, esPlantilla: true, gimnasioId: null });
const DE_LA_CASA = resumen("r-casa", "Rutina de la casa", { propietario: "gimnasio", autorId: null, esPlantilla: true, cantidadEjercicios: 1, resumen: ["Sentadilla con barra"] });
const DE_ELENA = resumen("r-fuerza", "Fuerza base 3 días", { propietario: "entrenador", autorId: "elena", autorNombre: "Elena E.", esPlantilla: true });
const TODAS = [TORSO, PIERNAS, PLAN, GENERAL, DE_LA_CASA, DE_ELENA];
const CARPETAS = [{ id: "c1", nombre: "Lunes y jueves", orden: 0 }];

// Ids de ejercicio con forma de UUID: el editor los valida con ejercicioDeRutinaSchema.
const ID = {
  banca: "00000000-0000-4000-8000-000000000001",
  curl: "00000000-0000-4000-8000-000000000002",
  plancha: "00000000-0000-4000-8000-000000000003",
  remo: "00000000-0000-4000-8000-000000000004",
  sentadilla: "00000000-0000-4000-8000-000000000005",
  aperturas: "00000000-0000-4000-8000-000000000006",
} as const;

const ej = (id: string, nombre: string, extra: Partial<EjercicioEnRutina> = {}, info: Partial<EjercicioEnRutina["ejercicio"]> = {}): EjercicioEnRutina => ({
  id: `d-${id}`,
  ejercicioId: id,
  orden: 0,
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
  ejercicio: { id, nombre, tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: [], mediaPath: null, borrado: false, ...info },
  ...extra,
});

const detalle = (r: ResumenRutina, ejercicios: EjercicioEnRutina[], extra: Partial<Detalle> = {}): Detalle => ({
  id: r.id,
  propietario: r.propietario,
  gimnasioId: r.gimnasioId,
  usuarioId: r.autorId,
  carpetaId: r.carpetaId,
  nombre: r.nombre,
  notas: r.notas,
  esPlantilla: r.esPlantilla,
  origenRutinaId: r.origenRutinaId,
  origenPropietario: null,
  ejercicios,
  ...extra,
});

const DETALLES: Record<string, Detalle> = {
  "r-torso": detalle(
    TORSO,
    [
      ej(ID.banca, "Press de banca", { seriesObjetivo: 4, repsMin: 8, repsMax: 12, pesoObjetivoKg: 60, descansoS: 90, notas: "Bajá controlado" }),
      ej(ID.curl, "Curl de bíceps con mancuernas", { grupoSuperserie: 1, seriesObjetivo: 2, repsObjetivo: 12, descansoS: 0 }, { tipo: "peso_reps", musculoPrimario: "biceps" }),
      ej(ID.plancha, "Plancha", { grupoSuperserie: 1, seriesObjetivo: 2, duracionObjetivoS: 30, descansoS: 60 }, { tipo: "duracion", musculoPrimario: "abdominales" }),
      ej(ID.remo, "Remo con banda en casa", { seriesObjetivo: 3, repsObjetivo: 15 }, { borrado: true, musculoPrimario: "dorsales" }),
    ],
    { notas: "Tres veces por semana.", origenPropietario: "plataforma" },
  ),
  "r-piernas": detalle(PIERNAS, [ej(ID.sentadilla, "Sentadilla con barra", { seriesObjetivo: 3 })]),
  "r-plan": detalle(PLAN, [ej(ID.banca, "Press de banca", { seriesObjetivo: 4, repsObjetivo: 8, pesoObjetivoKg: 60 })]),
  "r-general": detalle(GENERAL, [ej(ID.banca, "Press de banca", { seriesObjetivo: 4, repsMin: 6, repsMax: 10 })], {
    notas: "Día de torso.",
  }),
  "r-casa": detalle(DE_LA_CASA, [ej(ID.sentadilla, "Sentadilla con barra")]),
  "r-fuerza": detalle(DE_ELENA, [ej(ID.sentadilla, "Sentadilla con barra")]),
  "r-copia": detalle(resumen("r-copia", "Torso/Pierna · Torso"), [ej(ID.banca, "Press de banca")], { origenPropietario: "plataforma", origenRutinaId: "r-general" }),
};

const BIBLIOTECA: Ejercicio[] = [
  { id: ID.aperturas, ambito: "global", gimnasioId: null, usuarioId: null, nombre: "Aperturas con mancuernas", equipamiento: "mancuerna", musculoPrimario: "pecho", musculosSecundarios: [], tipo: "peso_reps", instrucciones: null, erroresComunes: null, mediaPath: null, duplicadoDe: null },
  { id: ID.plancha, ambito: "global", gimnasioId: null, usuarioId: null, nombre: "Plancha", equipamiento: "ninguno", musculoPrimario: "abdominales", musculosSecundarios: [], tipo: "duracion", instrucciones: null, erroresComunes: null, mediaPath: null, duplicadoDe: null },
];

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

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
      "rutinas/_layout": LayoutRutinas,
      "rutinas/[id]/index": DetalleRutina,
      "rutinas/[id]/editar": EditarRutina,
      "rutinas/nueva": NuevaRutina,
      "rutinas/explorar": Explorar,
      "rutinas/elegir-ejercicios": ElegirEjercicios,
    },
    { initialUrl: url },
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockContexto.servicio = "activo";
  mockContexto.unidad = "kg";
  mockLib.listarRutinas.mockResolvedValue(TODAS);
  mockLib.listarCarpetas.mockResolvedValue(CARPETAS);
  mockLib.obtenerRutina.mockImplementation(async (id) => {
    const d = DETALLES[id];
    if (!d) throw new lib.ErrorRutina("RUTINA_INEXISTENTE");
    return d;
  });
  mockEjercicios.buscarEjercicios.mockResolvedValue(BIBLIOTECA);
});

// ---------------------------------------------------------------------------
// 3.1 Mis rutinas (D1, D11)
// ---------------------------------------------------------------------------

describe("Requirement: Mis rutinas en Entrenamiento", () => {
  it("asignadas primero, carpetas plegables y rutinas sin carpeta; sin plantillas", async () => {
    await abrir("/entrenamiento");
    expect(await screen.findByText("Plan de Santiago · Semana 1")).toBeTruthy();
    expect(screen.getByText("De tu entrenador")).toBeTruthy();
    expect(screen.getByText("De Elena")).toBeTruthy();
    expect(screen.getByText("Lunes y jueves · 1")).toBeTruthy();
    expect(screen.getByText("Torso")).toBeTruthy();
    expect(screen.getAllByText("Press de banca, Jalón al pecho en polea y 2 más").length).toBeGreaterThan(0);
    expect(screen.getByText("Mi rutina de piernas")).toBeTruthy();
    expect(screen.queryByText("Torso/Pierna · Torso")).toBeNull();

    await fireEvent.press(screen.getByLabelText("Plegar Lunes y jueves"));
    expect(screen.queryByText("Torso")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Desplegar Lunes y jueves"));
    expect(screen.getByText("Torso")).toBeTruthy();
  });

  it("tocar una rutina abre su detalle", async () => {
    await abrir("/entrenamiento");
    await fireEvent.press(await screen.findByText("Mi rutina de piernas"));
    expect(await screen.findByTestId("detalle-rutina")).toBeTruthy();
    expect(screen.getByText("Sentadilla con barra")).toBeTruthy();
  });

  it("sin rutinas propias ni asignadas muestra el estado vacío, con los botones habilitados", async () => {
    mockLib.listarRutinas.mockResolvedValue([GENERAL]);
    mockLib.listarCarpetas.mockResolvedValue([]);
    await abrir("/entrenamiento");
    expect(await screen.findByText("Todavía no tenés rutinas")).toBeTruthy();
    await fireEvent.press(screen.getByText("Explorar plantillas"));
    expect(await screen.findByTestId("explorar")).toBeTruthy();
  });

  it("sin conexión ofrece reintentar", async () => {
    mockLib.listarRutinas.mockRejectedValueOnce(new lib.ErrorRutina("SIN_CONEXION"));
    await abrir("/entrenamiento");
    expect(await screen.findByText("Sin conexión")).toBeTruthy();
    await fireEvent.press(screen.getByText("Reintentar"));
    expect(await screen.findByText("Torso")).toBeTruthy();
  });

  it("con la cadena suspendida se ven, pero no se crean", async () => {
    mockContexto.servicio = "suspendido";
    await abrir("/entrenamiento");
    expect(await screen.findByText("Servicio suspendido")).toBeTruthy();
    expect(await screen.findByText("Torso")).toBeTruthy();
    expect(screen.getByTestId("nueva-rutina")).toBeDisabled();
  });
});

// ---------------------------------------------------------------------------
// 3.2 Detalle (D3)
// ---------------------------------------------------------------------------

describe("Requirement: Detalle de la rutina", () => {
  it("rutina propia: origen, superserie, ejercicio borrado y Empezar deshabilitado", async () => {
    await abrir("/rutinas/r-torso");
    expect(await screen.findByText("Torso")).toBeTruthy();
    expect(screen.getByText("Copiada de una plantilla general")).toBeTruthy();
    expect(screen.getByText("Tres veces por semana.")).toBeTruthy();
    expect(screen.getByText("4 series · 8–12 reps · 60 kg · descanso 1:30")).toBeTruthy();
    expect(screen.getByText("Bajá controlado")).toBeTruthy();
    expect(screen.getByText("Superserie")).toBeTruthy();
    expect(screen.getByText("2 series · 0:30 · descanso 1:00")).toBeTruthy();
    expect(screen.getByText("Borrado de la biblioteca")).toBeTruthy();
    expect(screen.getByTestId("empezar-rutina")).toBeDisabled();
    expect(screen.getByText("Editar")).toBeTruthy();
  });

  it("el peso se muestra en libras si el socio las prefiere", async () => {
    mockContexto.unidad = "lb";
    await abrir("/rutinas/r-torso");
    expect(await screen.findByText("4 series · 8–12 reps · 132,3 lb · descanso 1:30")).toBeTruthy();
  });

  it("rutina asignada: solo lectura y se copia para editarla", async () => {
    mockLib.copiarRutina.mockResolvedValue("r-copia");
    await abrir("/rutinas/r-plan");
    expect(await screen.findByText("Asignada por Elena E.")).toBeTruthy();
    expect(screen.getByText("Solo lectura")).toBeTruthy();
    expect(screen.queryByText("Editar")).toBeNull();
    await fireEvent.press(screen.getByText("Copiar para editarla"));
    await waitFor(() => expect(mockLib.copiarRutina).toHaveBeenCalledWith("r-plan", "norte"));
    expect(await screen.findByText("Copiada a Mis rutinas")).toBeTruthy();
    expect(await screen.findByText("Editar")).toBeTruthy();
  });

  it("plantilla: muestra el origen y se copia a Mis rutinas", async () => {
    mockLib.copiarRutina.mockResolvedValue("r-copia");
    await abrir("/rutinas/r-general");
    expect(await screen.findByText("Plantilla general")).toBeTruthy();
    await fireEvent.press(screen.getByText("Copiar a Mis rutinas"));
    expect(await screen.findByText("Copiada a Mis rutinas")).toBeTruthy();
    expect(screen.getByText("Copiada de una plantilla general")).toBeTruthy();
  });

  it("con la cadena suspendida, la plantilla se lee pero no se copia", async () => {
    mockContexto.servicio = "suspendido";
    await abrir("/rutinas/r-general");
    expect(await screen.findByText("Servicio suspendido")).toBeTruthy();
    expect(screen.getByTestId("copiar-rutina")).toBeDisabled();
  });

  it("una rutina que ya no está", async () => {
    await abrir("/rutinas/no-existe");
    expect(await screen.findByText("Esta rutina ya no está")).toBeTruthy();
  });
});


// ---------------------------------------------------------------------------
// 4.1 Editor (D4 a D7)
// ---------------------------------------------------------------------------

const ordenTarjetas = () => screen.getAllByTestId(/^tarjeta-/).map((x) => String(x.props.testID));

const elegir = async (...nombres: string[]) => {
  await fireEvent.press(screen.getByTestId("agregar-ejercicios"));
  expect(await screen.findByTestId("elegir-ejercicios")).toBeTruthy();
  for (const n of nombres) await fireEvent.press(await screen.findByText(n));
  await fireEvent.press(screen.getByTestId("agregar-elegidos"));
  expect(await screen.findByTestId("editor-rutina")).toBeTruthy();
};

describe("Requirement: Crear y editar una rutina propia", () => {
  it("crea una rutina con nombre y ejercicios elegidos de la biblioteca, en ese orden", async () => {
    mockLib.guardarRutina.mockResolvedValue("r-nueva");
    mockLib.obtenerRutina.mockImplementation(async (id) => DETALLES[id] ?? detalle(resumen("r-nueva", "Empuje"), []));
    await abrir("/rutinas/nueva");
    expect(await screen.findByText("Nueva rutina")).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("campo-nombre-rutina"), "  Empuje ");
    await elegir("Plancha", "Aperturas con mancuernas");
    expect(screen.getByText("Ejercicios · 2")).toBeTruthy();
    expect(ordenTarjetas()).toEqual(["tarjeta-Plancha", "tarjeta-Aperturas con mancuernas"]);

    await fireEvent.press(screen.getByTestId("guardar-rutina"));
    await waitFor(() => expect(mockLib.guardarRutina).toHaveBeenCalled());
    const [gimnasio, id, rutina] = mockLib.guardarRutina.mock.calls[0]!;
    expect(gimnasio).toBe("norte");
    expect(id).toBeNull();
    expect(rutina.nombre).toBe("Empuje");
    expect(rutina.ejercicios.map((e) => e.ejercicioId)).toEqual([ID.plancha, ID.aperturas]);
    expect(await screen.findByTestId("detalle-rutina")).toBeTruthy();
  });

  it("sin nombre no guarda y marca el campo", async () => {
    await abrir("/rutinas/nueva");
    await fireEvent.press(await screen.findByTestId("guardar-rutina"));
    expect(await screen.findByText("Poné un nombre de hasta 80 caracteres.")).toBeTruthy();
    expect(mockLib.guardarRutina).not.toHaveBeenCalled();
  });

  it("los objetivos dependen del tipo: peso y reps para peso_reps, duración para duracion", async () => {
    await abrir("/rutinas/nueva");
    await screen.findByTestId("editor-rutina");
    await elegir("Aperturas con mancuernas", "Plancha");

    await fireEvent.press(screen.getByTestId("tarjeta-Aperturas con mancuernas"));
    expect(await screen.findByTestId("hoja-objetivos")).toBeTruthy();
    expect(screen.getByTestId("objetivo-peso")).toBeTruthy();
    expect(screen.queryByTestId("objetivo-duracion")).toBeNull();
    await fireEvent.press(screen.getByTestId("objetivo-series-mas"));
    await fireEvent.press(screen.getByTestId("objetivo-series-mas"));
    await fireEvent.changeText(screen.getByTestId("objetivo-peso"), "20");
    await fireEvent.changeText(screen.getByTestId("objetivo-reps"), "12");
    await fireEvent.press(screen.getByTestId("objetivo-descanso-mas"));
    await fireEvent.press(screen.getByTestId("objetivo-descanso-mas"));
    await fireEvent.press(screen.getByTestId("objetivos-listo"));
    expect(await screen.findByText("2 series · 12 reps · 20 kg · descanso 0:15")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("tarjeta-Plancha"));
    expect(await screen.findByTestId("objetivo-duracion")).toBeTruthy();
    expect(screen.queryByTestId("objetivo-peso")).toBeNull();
    expect(screen.queryByTestId("objetivo-reps")).toBeNull();
  });

  it("un rango con el mínimo mayor que el máximo no se puede confirmar", async () => {
    await abrir("/rutinas/nueva");
    await screen.findByTestId("editor-rutina");
    await elegir("Aperturas con mancuernas");
    await fireEvent.press(screen.getByTestId("tarjeta-Aperturas con mancuernas"));
    await fireEvent.press(await screen.findByText("Rango"));
    await fireEvent.changeText(screen.getByTestId("objetivo-reps-min"), "12");
    await fireEvent.changeText(screen.getByTestId("objetivo-reps-max"), "8");
    expect(await screen.findByText("El mínimo no puede ser mayor que el máximo.")).toBeTruthy();
    expect(screen.getByTestId("objetivos-listo")).toBeDisabled();
  });

  it("agrupa en superserie, reordena con Subir y Bajar y quita un ejercicio", async () => {
    mockLib.guardarRutina.mockResolvedValue("r-piernas");
    await abrir("/rutinas/r-piernas/editar");
    expect(await screen.findByText("Editar rutina")).toBeTruthy();
    expect(screen.getByTestId("campo-nombre-rutina").props.value).toBe("Mi rutina de piernas");
    await elegir("Aperturas con mancuernas", "Plancha");

    await fireEvent.press(screen.getByTestId("opciones-Sentadilla con barra"));
    await fireEvent.press(await screen.findByText("Agrupar con el siguiente"));
    expect(await screen.findByText("Superserie")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("opciones-Plancha"));
    await fireEvent.press(await screen.findByText("Subir"));
    await waitFor(() => expect(ordenTarjetas()).toEqual(["tarjeta-Sentadilla con barra", "tarjeta-Plancha", "tarjeta-Aperturas con mancuernas"]));

    await fireEvent.press(screen.getByTestId("opciones-Sentadilla con barra"));
    await fireEvent.press(await screen.findByText("Bajar"));
    await fireEvent.press(screen.getByTestId("opciones-Aperturas con mancuernas"));
    await fireEvent.press(await screen.findByText("Quitar de la rutina"));
    await waitFor(() => expect(ordenTarjetas()).toEqual(["tarjeta-Plancha", "tarjeta-Sentadilla con barra"]));

    await fireEvent.press(screen.getByTestId("guardar-rutina"));
    await waitFor(() => expect(mockLib.guardarRutina).toHaveBeenCalled());
    const [, id, rutina] = mockLib.guardarRutina.mock.calls[0]!;
    expect(id).toBe("r-piernas");
    expect(rutina.ejercicios.map((e) => e.ejercicioId)).toEqual([ID.plancha, ID.sentadilla]);
    expect(rutina.ejercicios[0]!.seriesObjetivo).toBeNull();
    expect(rutina.ejercicios[1]!.seriesObjetivo).toBe(3);
  });

  it("cancelar con cambios pide confirmación; Seguir editando conserva el borrador", async () => {
    await abrir("/rutinas/r-piernas/editar");
    await fireEvent.changeText(await screen.findByTestId("campo-nombre-rutina"), "Piernas pesadas");
    await fireEvent.press(screen.getByTestId("cancelar-editor"));
    expect(await screen.findByText("¿Descartar los cambios?")).toBeTruthy();
    await fireEvent.press(screen.getByText("Seguir editando"));
    expect(screen.getByTestId("campo-nombre-rutina").props.value).toBe("Piernas pesadas");
    await fireEvent.press(screen.getByTestId("cancelar-editor"));
    await fireEvent.press(await screen.findByText("Descartar"));
    expect(mockLib.guardarRutina).not.toHaveBeenCalled();
  });

  it("si la base rechaza el guardado, muestra el error y no sale", async () => {
    mockLib.guardarRutina.mockRejectedValue(new lib.ErrorRutina("EJERCICIO_NO_PERMITIDO"));
    await abrir("/rutinas/r-piernas/editar");
    await screen.findByTestId("campo-nombre-rutina");
    await fireEvent.press(screen.getByTestId("guardar-rutina"));
    expect(await screen.findByTestId("error-guardar")).toBeTruthy();
    expect(screen.getByTestId("editor-rutina")).toBeTruthy();
  });

  it("no se puede editar una rutina asignada", async () => {
    await abrir("/rutinas/r-plan/editar");
    expect(await screen.findByTestId("rutina-inexistente")).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// 5.1 Carpetas, acciones de la rutina y Explorar (D8, D9)
// ---------------------------------------------------------------------------

describe("Requirement: Carpetas de Mis rutinas", () => {
  it("crea una carpeta con el nombre recortado, al final", async () => {
    mockLib.crearCarpeta.mockResolvedValue("c2");
    await abrir("/entrenamiento");
    await fireEvent.press(await screen.findByTestId("nueva-carpeta"));
    await fireEvent.changeText(await screen.findByTestId("campo-dialogo"), "  Martes ");
    await fireEvent.press(screen.getByTestId("confirmar-dialogo"));
    await waitFor(() => expect(mockLib.crearCarpeta).toHaveBeenCalledWith("norte", "yo", "Martes", 1));
  });

  it("renombra una carpeta desde sus opciones", async () => {
    mockLib.renombrarCarpeta.mockResolvedValue();
    await abrir("/entrenamiento");
    await fireEvent.press(await screen.findByLabelText("Opciones de Lunes y jueves"));
    await fireEvent.press(await screen.findByText("Renombrar"));
    const campo = await screen.findByTestId("campo-dialogo");
    expect(campo.props.value).toBe("Lunes y jueves");
    await fireEvent.changeText(campo, "Lunes, miércoles y viernes");
    await fireEvent.press(screen.getByTestId("confirmar-dialogo"));
    await waitFor(() => expect(mockLib.renombrarCarpeta).toHaveBeenCalledWith("c1", "Lunes, miércoles y viernes"));
  });

  it("borrar una carpeta avisa cuántas rutinas quedan sin carpeta y no borra rutinas", async () => {
    mockLib.borrarCarpeta.mockResolvedValue();
    await abrir("/entrenamiento");
    await fireEvent.press(await screen.findByLabelText("Opciones de Lunes y jueves"));
    await fireEvent.press(await screen.findByText("Borrar carpeta"));
    expect(await screen.findByText("Su rutina queda sin carpeta. No se borra ninguna rutina.")).toBeTruthy();
    await fireEvent.press(screen.getAllByText("Borrar carpeta").at(-1)!);
    await waitFor(() => expect(mockLib.borrarCarpeta).toHaveBeenCalledWith("c1"));
    expect(mockLib.borrarRutina).not.toHaveBeenCalled();
  });

  it("mueve una rutina a una carpeta desde su detalle", async () => {
    mockLib.moverACarpeta.mockResolvedValue();
    await abrir("/rutinas/r-piernas");
    await fireEvent.press(await screen.findByTestId("mas-acciones"));
    await fireEvent.press(await screen.findByTestId("mover-rutina"));
    const hoja = await screen.findByTestId("hoja-mover");
    await fireEvent.press(within(hoja).getByText("Lunes y jueves"));
    await waitFor(() => expect(mockLib.moverACarpeta).toHaveBeenCalledWith("r-piernas", "c1"));
  });
});

describe("Requirement: Acciones de una rutina propia", () => {
  it("duplicar abre la copia con su aviso", async () => {
    mockLib.copiarRutina.mockResolvedValue("r-copia");
    await abrir("/rutinas/r-piernas");
    await fireEvent.press(await screen.findByTestId("mas-acciones"));
    await fireEvent.press(await screen.findByTestId("duplicar-rutina"));
    await waitFor(() => expect(mockLib.copiarRutina).toHaveBeenCalledWith("r-piernas", "norte"));
    expect(await screen.findByText("Duplicada en Mis rutinas")).toBeTruthy();
  });

  it("borrar pide confirmación y vuelve a Entrenamiento", async () => {
    mockLib.borrarRutina.mockResolvedValue();
    await abrir("/rutinas/r-piernas");
    await fireEvent.press(await screen.findByTestId("mas-acciones"));
    await fireEvent.press(await screen.findByTestId("borrar-rutina"));
    expect(await screen.findByText('¿Borrar "Mi rutina de piernas"?')).toBeTruthy();
    expect(mockLib.borrarRutina).not.toHaveBeenCalled();
    await fireEvent.press(screen.getAllByText("Borrar").at(-1)!);
    await waitFor(() => expect(mockLib.borrarRutina).toHaveBeenCalledWith("r-piernas"));
  });

  it("una rutina asignada no ofrece editar ni más acciones", async () => {
    await abrir("/rutinas/r-plan");
    expect(await screen.findByTestId("detalle-rutina")).toBeTruthy();
    expect(screen.queryByTestId("editar-rutina")).toBeNull();
    expect(screen.queryByTestId("mas-acciones")).toBeNull();
  });
});

describe("Requirement: Explorar plantillas", () => {
  it("muestra generales, del gimnasio y de entrenadores agrupadas por autor", async () => {
    await abrir("/rutinas/explorar");
    expect(await screen.findByText("Torso/Pierna · Torso")).toBeTruthy();
    expect(screen.queryByText("Rutina de la casa")).toBeNull();
    await fireEvent.press(screen.getByText("Del gimnasio"));
    expect(await screen.findByText("Rutina de la casa")).toBeTruthy();
    expect(screen.queryByText("Torso/Pierna · Torso")).toBeNull();
    await fireEvent.press(screen.getByText("De entrenadores"));
    expect(await screen.findByText("Fuerza base 3 días")).toBeTruthy();
    expect(screen.getByText("Elena E.")).toBeTruthy();
    expect(screen.queryByText("Plan de Santiago · Semana 1")).toBeNull();
  });

  it("abrir una plantilla y copiarla abre la copia en Mis rutinas", async () => {
    mockLib.copiarRutina.mockResolvedValue("r-copia");
    await abrir("/rutinas/explorar");
    await fireEvent.press(await screen.findByText("Torso/Pierna · Torso"));
    expect(await screen.findByText("Día de torso.")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("copiar-rutina"));
    await waitFor(() => expect(mockLib.copiarRutina).toHaveBeenCalledWith("r-general", "norte"));
    expect(await screen.findByText("Copiada a Mis rutinas")).toBeTruthy();
  });
});

describe("Requirement: Carpetas vacías", () => {
  it("una carpeta abierta sin rutinas lo dice, y las rutinas sueltas siguen a la vista", async () => {
    mockLib.listarRutinas.mockResolvedValue([{ ...TORSO, carpetaId: null }, PIERNAS]);
    await abrir("/entrenamiento");
    expect(await screen.findByText("Lunes y jueves · 0")).toBeTruthy();
    expect(screen.getByText("Carpeta vacía")).toBeTruthy();
    expect(screen.getByText("Torso")).toBeTruthy();
  });
});
