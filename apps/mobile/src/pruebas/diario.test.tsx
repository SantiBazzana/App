import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Nutricion from "@/app/(tabs)/nutricion";
import LayoutNutricion from "@/app/nutricion/_layout";
import Agregar from "@/app/nutricion/agregar";
import DetalleAlimento from "@/app/nutricion/alimento";
import CargaRapida from "@/app/nutricion/carga-rapida";
import PantallaMetas from "@/app/nutricion/metas";
import Objetivos from "@/app/nutricion/objetivos";
import { reiniciarBorrados } from "@/estado/diario";
import * as libDiario from "@/lib/diario";
import * as libMetas from "@/lib/metas";
import * as libNutricionista from "@/lib/nutricionista";
import type { AlimentoEncontrado, AlimentoReciente, ItemDiario } from "@/lib/diario";
import { hoyIso, sumarDias } from "@/lib/fecha";
import type { MetaDeLaApp } from "@/lib/metas";

// Diario de comidas (C-23) con el router real: un test por escenario de la spec diario-de-comidas.
// La red (lib/diario y lib/metas) se reemplaza por dobles; los cálculos de @app/shared son los reales.

const mockDatos: {
  red: boolean;
  metas: MetaDeLaApp[];
  entrenamientos: { inicio: string }[];
  dias: Record<string, ItemDiario[]>;
  agua: { id: string; ml: number; creado_en: string }[];
  recientes: AlimentoReciente[];
  catalogo: AlimentoEncontrado[];
} = { red: true, metas: [], entrenamientos: [], dias: {}, agua: [], recientes: [], catalogo: [] };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/offline/red", () => ({
  ...jest.requireActual<typeof import("@/offline/red")>("@/offline/red"),
  hayRed: async () => mockDatos.red,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/lib/metas", () => ({
  ...jest.requireActual<typeof import("@/lib/metas")>("@/lib/metas"),
  traerMetas: jest.fn(async () => mockDatos.metas),
  traerPerfilParaMetas: jest.fn(async () => ({ sexo: "femenino", fechaNacimiento: "2001-03-15", alturaCm: 165 })),
}));
jest.mock("@/lib/diario", () => {
  const real = jest.requireActual<typeof import("@/lib/diario")>("@/lib/diario");
  return {
    ...real,
    traerDia: jest.fn(async (_g: string, _u: string, fecha: string) => mockDatos.dias[fecha] ?? []),
    traerAgua: jest.fn(async () => real.aguaDesdeServidor(mockDatos.agua)),
    traerRecientes: jest.fn(async () => mockDatos.recientes),
    buscarAlimentos: jest.fn(async (_g: string, texto: string) =>
      mockDatos.catalogo.filter((a) => (a.nombre + " " + (a.marca ?? "")).toLowerCase().includes(texto.toLowerCase())),
    ),
    traerAlimento: jest.fn(async (id: string) => {
      const a = mockDatos.catalogo.find((x) => x.id === id);
      return a ? { nombre: a.nombre, fuente: a.fuente, kcal100g: a.kcal100g, proteinas100g: a.proteinas100g, carbohidratos100g: a.carbohidratos100g, grasas100g: a.grasas100g, porciones: a.porciones } : null;
    }),
    agregarAComida: jest.fn(async () => ({ ok: true })),
    editarItem: jest.fn(async () => ({ ok: true })),
    borrarItem: jest.fn(async () => ({ ok: true })),
    sumarVaso: jest.fn(async () => {
      mockDatos.agua.push({ id: `w${mockDatos.agua.length + 1}-${Math.random()}`, ml: 250, creado_en: new Date(Date.now() + mockDatos.agua.length * 1000).toISOString() });
      return { ok: true };
    }),
    quitarToma: jest.fn(async (id: string) => {
      mockDatos.agua = mockDatos.agua.filter((w) => w.id !== id);
      return { ok: true };
    }),
  };
});
jest.mock("@/lib/nutricionista", () => ({
  ...jest.requireActual<typeof import("@/lib/nutricionista")>("@/lib/nutricionista"),
  traerMiNutricionista: jest.fn(async () => null),
  traerMiDieta: jest.fn(async () => null),
}));
jest.mock("@/estado/offline", () => ({
  CLAVE_OFFLINE: "offline",
  useOffline: () => ({ ctx: { usuarioId: "yo", gimnasioId: "norte", base: { transaccion: (fn: (tx: unknown) => unknown) => fn({}) } } }),
}));
jest.mock("@/offline/progreso-local", () => ({
  entrenamientosLocales: async () => ({ entrenamientos: mockDatos.entrenamientos, borrados: [] }),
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

const lib = {
  agregar: () => jest.mocked(libDiario.agregarAComida),
  editar: () => jest.mocked(libDiario.editarItem),
  borrar: () => jest.mocked(libDiario.borrarItem),
  buscar: () => jest.mocked(libDiario.buscarAlimentos),
};

const HOY = hoyIso();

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
  parametros: null,
  ...extra,
});

let n = 0;
const item = (momento: ItemDiario["momento"], nombre: string, kcal: number, extra: Partial<ItemDiario> = {}): ItemDiario => ({
  id: `i${++n}`,
  comidaId: `c-${momento}`,
  momento,
  nombre,
  kcal,
  proteinasG: 10,
  carbohidratosG: 20,
  grasasG: 5,
  alimentoId: `a-${nombre}`,
  recetaId: null,
  porcionId: null,
  porcionNombre: null,
  cantidadPorciones: null,
  gramos: 100,
  origen: "manual",
  creadoEn: `2026-12-07T10:00:0${n % 10}Z`,
  ...extra,
});

const alimento = (id: string, nombre: string, kcal100g: number, porciones: AlimentoEncontrado["porciones"], extra: Partial<AlimentoEncontrado> = {}): AlimentoEncontrado => ({
  id,
  nombre,
  marca: null,
  fuente: "usda",
  kcal100g,
  proteinas100g: 2.7,
  carbohidratos100g: 28.2,
  grasas100g: 0.3,
  porciones,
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
      "nutricion/agregar": Agregar,
      "nutricion/alimento": DetalleAlimento,
      "nutricion/carga-rapida": CargaRapida,
      "nutricion/metas": PantallaMetas,
      "nutricion/objetivos": Objetivos,
    },
    { initialUrl: url },
  );

describe("C-55b: lo que vino de la dieta", () => {
  it("en Tus metas avisa a un menor quién le habilitó «bajar grasa»", async () => {
    jest.mocked(libMetas.traerPerfilParaMetas).mockResolvedValue({ sexo: "femenino", fechaNacimiento: "2010-03-15", alturaCm: 165 });
    jest.mocked(libNutricionista.traerMiNutricionista).mockResolvedValue({
      disponibles: 1,
      vinculo: {
        nutricionistaId: "n1", nombre: "Lucía", apellido: null, sedes: [], desde: "2026-12-01T12:00:00Z", ultimoAcceso: null, atiende: true,
        secciones: [], deficitHabilitadoEn: "2026-12-16T15:00:00Z",
      },
    });
    mockDatos.metas = [meta("todos", 2000, { objetivo: "bajar_grasa" })];
    await abrir("/nutricion/metas");
    expect(await screen.findByText("Tu nutricionista habilitó «bajar grasa»")).toBeTruthy();
    expect(screen.getByText("Lucía lo habilitó el 16/12. Si dejás de compartir, se quita.")).toBeTruthy();
  });

  it("se marca, y dice si le cambiaron los gramos", async () => {
    mockDatos.dias[HOY] = [
      item("almuerzo", "Pollo", 300, { origen: "dieta", gramos: 180, gramosDieta: 180 }),
      item("almuerzo", "Arroz", 200, { origen: "dieta", gramos: 150, gramosDieta: 200 }),
    ];
    await abrir("/nutricion");
    expect(await screen.findByText("De la dieta")).toBeTruthy();
    expect(screen.getByText("De la dieta, con cambios")).toBeTruthy();
  });
});

beforeEach(() => {
  jest.clearAllMocks();
  reiniciarBorrados();
  mockDatos.red = true;
  mockDatos.metas = [meta("todos", 2000)];
  mockDatos.entrenamientos = [];
  mockDatos.dias = {};
  mockDatos.agua = [];
  mockDatos.recientes = [];
  mockDatos.catalogo = [];
});

describe("Requirement: Diario del día", () => {
  it("Día con comidas — ve lo consumido y lo que queda", async () => {
    mockDatos.dias[HOY] = [item("desayuno", "Tostadas", 450), item("almuerzo", "Milanesa", 1000)];
    await abrir("/nutricion");
    expect(await screen.findByTestId("kcal-restantes")).toHaveTextContent("550");
    expect(screen.getByTestId("kcal-de-hoy")).toHaveTextContent("de 2.000 kcal · comiste 1.450");
    expect(screen.getByText("Te quedan")).toBeTruthy();
  });

  it("Se pasó de la meta — muestra por cuánto", async () => {
    mockDatos.dias[HOY] = [item("cena", "Pizza", 2300)];
    await abrir("/nutricion");
    expect(await screen.findByText("Te pasaste")).toBeTruthy();
    expect(screen.getByTestId("kcal-restantes")).toHaveTextContent("+300");
  });

  it("Día de entreno — los restantes salen de la meta de entreno", async () => {
    mockDatos.metas = [meta("entreno", 2200), meta("descanso", 1900)];
    mockDatos.entrenamientos = [{ inicio: new Date().toISOString() }];
    mockDatos.dias[HOY] = [item("almuerzo", "Arroz", 1000)];
    await abrir("/nutricion");
    expect(await screen.findByText("Día de entreno")).toBeTruthy();
    expect(screen.getByTestId("kcal-restantes")).toHaveTextContent("1.200");
  });
});

describe("Requirement: Momentos del día", () => {
  it("Momento sin comidas — aparece vacío con la acción de agregar", async () => {
    mockDatos.dias[HOY] = [item("desayuno", "Café con leche", 120)];
    await abrir("/nutricion");
    const merienda = await screen.findByTestId("momento-merienda");
    expect(within(merienda).getByTestId("subtotal-merienda")).toHaveTextContent("—");
    expect(within(merienda).getByRole("button", { name: "Agregar en Merienda" })).toBeTruthy();
    expect(screen.getByTestId("subtotal-desayuno")).toHaveTextContent("120 kcal");
    for (const m of ["desayuno", "almuerzo", "merienda", "cena", "colacion"]) expect(screen.getByTestId(`momento-${m}`)).toBeTruthy();
  });
});

describe("Requirement: Agregar por búsqueda", () => {
  it("Búsqueda por sinónimo — la base devuelve Palta y la app la muestra", async () => {
    lib.buscar().mockImplementation(async (_g, texto) => (texto === "aguacate" ? [alimento("palta", "Palta", 160, [{ id: "p-u", nombre: "unidad", gramos: 150 }])] : []));
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=almuerzo`);
    await fireEvent.changeText(await screen.findByTestId("buscar-alimento"), "aguacate");
    expect(await screen.findByText("Palta")).toBeTruthy();
    expect(lib.buscar()).toHaveBeenLastCalledWith("norte", "aguacate");
  });

  it("Vista previa por porción — 2 tazas de arroz son 410,8 kcal y se guardan en el momento y día", async () => {
    mockDatos.catalogo = [alimento("arroz", "Arroz blanco cocido", 130, [{ id: "p-taza", nombre: "taza", gramos: 158 }])];
    await abrir(`/nutricion/alimento?fecha=${HOY}&momento=almuerzo&alimentoId=arroz`);
    await fireEvent.press(await screen.findByTestId("mas"));
    await fireEvent.press(screen.getByTestId("mas"));
    expect(screen.getByTestId("cantidad")).toHaveTextContent("2");
    expect(screen.getByTestId("vista-kcal")).toHaveTextContent("410,8");
    await fireEvent.press(screen.getByTestId("guardar-item"));
    await waitFor(() => expect(lib.agregar()).toHaveBeenCalledWith("norte", HOY, "almuerzo", { alimentoId: "arroz", porcionId: "p-taza", cantidadPorciones: 2 }));
  });

  it("por gramos — guarda los gramos tipeados", async () => {
    mockDatos.catalogo = [alimento("arroz", "Arroz blanco cocido", 130, [{ id: "p-taza", nombre: "taza", gramos: 158 }])];
    await abrir(`/nutricion/alimento?fecha=${HOY}&momento=almuerzo&alimentoId=arroz`);
    await fireEvent.press(await screen.findByRole("radio", { name: "Gramos" }));
    await fireEvent.changeText(screen.getByTestId("campo-gramos"), "180");
    expect(screen.getByTestId("vista-kcal")).toHaveTextContent("234");
    await fireEvent.press(screen.getByTestId("guardar-item"));
    await waitFor(() => expect(lib.agregar()).toHaveBeenCalledWith("norte", HOY, "almuerzo", { alimentoId: "arroz", gramos: 180 }));
  });

  it("Sin texto suficiente — con una letra muestra los recientes y no busca", async () => {
    mockDatos.recientes = [reciente()];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    await fireEvent.changeText(await screen.findByTestId("buscar-alimento"), "h");
    expect(await screen.findByTestId("recientes")).toBeTruthy();
    expect(screen.getByText("Huevo duro")).toBeTruthy();
    expect(lib.buscar()).not.toHaveBeenCalled();
  });
});

function reciente(): AlimentoReciente {
  return {
    alimentoId: "huevo",
    nombre: "Huevo duro",
    kcal100g: 155,
    proteinas100g: 12.6,
    carbohidratos100g: 1.1,
    grasas100g: 10.6,
    porcionId: "p-unidad",
    porcionNombre: "unidad",
    cantidadPorciones: 2,
    gramos: 100,
    porciones: [{ id: "p-unidad", nombre: "unidad", gramos: 50 }],
  };
}

describe("Requirement: Alimentos recientes", () => {
  it("Agregar un reciente — se agregan 2 unidades al desayuno del día elegido", async () => {
    mockDatos.recientes = [reciente()];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    expect(await screen.findByText(/2 unidad · 100 g · 155 kcal/)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Agregar Huevo duro" }));
    await waitFor(() =>
      expect(lib.agregar()).toHaveBeenCalledWith("norte", HOY, "desayuno", { alimentoId: "huevo", porcionId: "p-unidad", cantidadPorciones: 2 }),
    );
  });
});

describe("Requirement: Carga rápida", () => {
  it("Carga rápida sin macros — guarda nombre y kcal", async () => {
    await abrir(`/nutricion/carga-rapida?fecha=${HOY}&momento=merienda`);
    await fireEvent.changeText(await screen.findByTestId("campo-nombre"), "Alfajor del kiosco");
    await fireEvent.changeText(screen.getByTestId("campo-kcal"), "250");
    await fireEvent.press(screen.getByTestId("guardar-rapida"));
    await waitFor(() => expect(lib.agregar()).toHaveBeenCalledWith("norte", HOY, "merienda", { nombre: "Alfajor del kiosco", kcal: 250 }));
  });

  it("sin nombre ni kcal no guarda y marca los campos", async () => {
    await abrir(`/nutricion/carga-rapida?fecha=${HOY}&momento=merienda`);
    await fireEvent.press(await screen.findByTestId("guardar-rapida"));
    expect(screen.getByText("Escribí un nombre de hasta 120 letras.")).toBeTruthy();
    expect(screen.getByText("Entre 0 y 20.000 kcal.")).toBeTruthy();
    expect(lib.agregar()).not.toHaveBeenCalled();
  });
});

describe("Requirement: Editar y borrar", () => {
  const pan = () =>
    item("desayuno", "Pan francés", 163, { id: "pan", alimentoId: "pan-frances", porcionId: "p-pan", porcionNombre: "unidad", cantidadPorciones: 1, gramos: 60 });

  it("Cambiar la cantidad — de 1 a 2 unidades", async () => {
    mockDatos.dias[HOY] = [pan()];
    mockDatos.catalogo = [alimento("pan-frances", "Pan francés", 272, [{ id: "p-pan", nombre: "unidad", gramos: 60 }, { id: "p-rodaja", nombre: "rodaja", gramos: 30 }])];
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByTestId("item-pan"));
    expect(await screen.findByText(/En Desayuno · hoy/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("mas"));
    await fireEvent.press(screen.getByTestId("mas"));
    await fireEvent.press(screen.getByTestId("guardar-item"));
    await waitFor(() => expect(lib.editar()).toHaveBeenCalledWith("pan", { porcionId: "p-pan", cantidadPorciones: 2 }));
    await waitFor(() => expect(screen).toHavePathname("/nutricion"));
  });

  it("Deshacer un borrado — el ítem vuelve y no se borra en la base", async () => {
    mockDatos.dias[HOY] = [pan(), item("desayuno", "Leche", 149)];
    mockDatos.catalogo = [alimento("pan-frances", "Pan francés", 272, [{ id: "p-pan", nombre: "unidad", gramos: 60 }])];
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByTestId("item-pan"));
    await fireEvent.press(await screen.findByTestId("borrar-item"));
    expect(await screen.findByTestId("aviso-deshacer")).toHaveTextContent(/Borraste "Pan francés"/);
    expect(screen.queryByTestId("item-pan")).toBeNull();
    expect(screen.getByTestId("subtotal-desayuno")).toHaveTextContent("149 kcal");
    await fireEvent.press(screen.getByTestId("deshacer"));
    expect(await screen.findByTestId("item-pan")).toBeTruthy();
    expect(screen.queryByTestId("aviso-deshacer")).toBeNull();
    expect(lib.borrar()).not.toHaveBeenCalled();
  });
});

describe("Requirement: Agua", () => {
  it("Sumar y quitar un vaso — 3 vasos menos 1 son 500 ml", async () => {
    mockDatos.metas = [meta("todos", 2000, { aguaMl: 2000 })];
    await abrir("/nutricion");
    expect(await screen.findByTestId("agua-total")).toHaveTextContent("0 ml");
    for (let i = 1; i <= 3; i++) {
      await fireEvent.press(screen.getByTestId("sumar-vaso"));
      await waitFor(() => expect(screen.getByTestId("agua-total")).toHaveTextContent(`${i * 250} ml`));
    }
    await fireEvent.press(screen.getByTestId("quitar-vaso"));
    await waitFor(() => expect(screen.getByTestId("agua-total")).toHaveTextContent("500 ml"));
    expect(screen.getByText(/de 2\.000 ml · 2 vasos de 250 ml/)).toBeTruthy();
  });
});

describe("Requirement: Otros días", () => {
  it("Cargar algo de ayer — la cena queda con la fecha de ayer", async () => {
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByTestId("dia-anterior"));
    expect(screen.getByTestId("dia-elegido")).toHaveTextContent("Ayer");
    await fireEvent.press(await screen.findByTestId("agregar-cena"));
    await fireEvent.press(await screen.findByTestId("carga-rapida"));
    await fireEvent.changeText(await screen.findByTestId("campo-nombre"), "Ñoquis");
    await fireEvent.changeText(screen.getByTestId("campo-kcal"), "600");
    await fireEvent.press(screen.getByTestId("guardar-rapida"));
    await waitFor(() => expect(lib.agregar()).toHaveBeenCalledWith("norte", sumarDias(HOY, -1), "cena", { nombre: "Ñoquis", kcal: 600 }));
  });

  it("Día siguiente a hoy — no está disponible", async () => {
    await abrir("/nutricion");
    expect((await screen.findByTestId("dia-siguiente")).props.accessibilityState).toMatchObject({ disabled: true });
  });
});

describe("Requirement: Sin conexión", () => {
  it("Se corta la conexión al guardar — avisa y conserva lo cargado", async () => {
    mockDatos.red = false;
    lib.agregar().mockResolvedValueOnce({ ok: false, codigo: "SIN_CONEXION", mensaje: libDiario.mensajeDeDiario("SIN_CONEXION") });
    await abrir(`/nutricion/carga-rapida?fecha=${HOY}&momento=merienda`);
    expect(await screen.findByTestId("sin-conexion")).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId("campo-nombre"), "Alfajor del kiosco");
    await fireEvent.changeText(screen.getByTestId("campo-kcal"), "250");
    expect(screen.getByTestId("guardar-rapida").props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByTestId("error-guardar")).toHaveTextContent(/Sin conexión/);
    expect(screen.getByTestId("campo-nombre").props.value).toBe("Alfajor del kiosco");
    expect(screen.getByTestId("campo-kcal").props.value).toBe("250");
  });

  it("en el diario avisa y deshabilita agregar", async () => {
    mockDatos.red = false;
    await abrir("/nutricion");
    expect(await screen.findByTestId("sin-conexion")).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId("agregar-desayuno").props.accessibilityState).toMatchObject({ disabled: true }));
  });
});
