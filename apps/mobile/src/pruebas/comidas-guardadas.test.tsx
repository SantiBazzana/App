import { semanaDe } from "@app/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Nutricion from "@/app/(tabs)/nutricion";
import LayoutNutricion from "@/app/nutricion/_layout";
import Agregar from "@/app/nutricion/agregar";
import DetalleAlimento from "@/app/nutricion/alimento";
import HistorialNutricion from "@/app/nutricion/historial";
import { mostrarAvisoNutricion } from "@/estado/comidas-guardadas";
import { reiniciarBorrados } from "@/estado/diario";
import * as libComidas from "@/lib/comidas-guardadas";
import type { ComidaGuardada, Favorito } from "@/lib/comidas-guardadas";
import type { AlimentoEncontrado, ItemDiario } from "@/lib/diario";
import { hoyIso, sumarDias } from "@/lib/fecha";
import * as libHistorial from "@/lib/historial-nutricion";
import type { MetaDeLaApp } from "@/lib/metas";

// Favoritos, comidas guardadas, copias e historial (C-53) con el router real: un test por escenario
// de las specs que se ve en la app. La red se reemplaza por dobles; los cálculos de @app/shared son los reales.

const mockDatos: {
  red: boolean;
  metas: MetaDeLaApp[];
  entrenamientos: { inicio: string }[];
  dias: Record<string, ItemDiario[]>;
  catalogo: AlimentoEncontrado[];
  favoritos: Favorito[];
  marcados: Set<string>;
  comidas: ComidaGuardada[];
  historial: { fecha: string; kcal: number; proteinasG: number; carbohidratosG: number; grasasG: number }[];
} = { red: true, metas: [], entrenamientos: [], dias: {}, catalogo: [], favoritos: [], marcados: new Set(), comidas: [], historial: [] };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/offline/red", () => ({
  ...jest.requireActual<typeof import("@/offline/red")>("@/offline/red"),
  hayRed: async () => mockDatos.red,
  fuentesDelSistema: { escucharRed: () => () => {}, escucharPrimerPlano: () => () => {} },
}));
jest.mock("@/lib/metas", () => ({
  ...jest.requireActual<typeof import("@/lib/metas")>("@/lib/metas"),
  traerMetas: jest.fn(async () => mockDatos.metas),
}));
jest.mock("@/lib/diario", () => {
  const real = jest.requireActual<typeof import("@/lib/diario")>("@/lib/diario");
  return {
    ...real,
    traerDia: jest.fn(async (_g: string, _u: string, fecha: string) => mockDatos.dias[fecha] ?? []),
    traerAgua: jest.fn(async () => []),
    traerRecientes: jest.fn(async () => []),
    traerAlimento: jest.fn(async (id: string) => {
      const a = mockDatos.catalogo.find((x) => x.id === id);
      return a ? { nombre: a.nombre, fuente: a.fuente, kcal100g: a.kcal100g, proteinas100g: a.proteinas100g, carbohidratos100g: a.carbohidratos100g, grasas100g: a.grasas100g, porciones: a.porciones } : null;
    }),
  };
});
jest.mock("@/lib/comidas-guardadas", () => {
  const real = jest.requireActual<typeof import("@/lib/comidas-guardadas")>("@/lib/comidas-guardadas");
  const clave = (ref: { alimentoId: string } | { recetaId: string }) => ("alimentoId" in ref ? ref.alimentoId : ref.recetaId);
  return {
    ...real,
    traerFavoritos: jest.fn(async () => mockDatos.favoritos),
    esFavorito: jest.fn(async (_g: string, ref: { alimentoId: string } | { recetaId: string }) => mockDatos.marcados.has(clave(ref))),
    marcarFavorito: jest.fn(async (_g: string, ref: { alimentoId: string } | { recetaId: string }) => {
      mockDatos.marcados.add(clave(ref));
      return { ok: true };
    }),
    desmarcarFavorito: jest.fn(async (_g: string, ref: { alimentoId: string } | { recetaId: string }) => {
      mockDatos.marcados.delete(clave(ref));
      return { ok: true };
    }),
    traerComidasGuardadas: jest.fn(async () => mockDatos.comidas),
    guardarComida: jest.fn(async () => ({ ok: true })),
    renombrarComidaGuardada: jest.fn(async () => ({ ok: true })),
    borrarComidaGuardada: jest.fn(async (id: string) => {
      mockDatos.comidas = mockDatos.comidas.filter((c) => c.id !== id);
      return { ok: true };
    }),
    cargarComidaGuardada: jest.fn(async () => ({ ok: true, dato: { agregados: 3, omitidos: [] } })),
    copiarComida: jest.fn(async () => ({ ok: true, dato: { agregados: 2, omitidos: [] } })),
    copiarDia: jest.fn(async () => ({ ok: true, dato: { agregados: 3, omitidos: [] } })),
  };
});
jest.mock("@/lib/historial-nutricion", () => ({
  ...jest.requireActual<typeof import("@/lib/historial-nutricion")>("@/lib/historial-nutricion"),
  traerDiasNutricion: jest.fn(async (_g: string, desde: string, hasta: string) => mockDatos.historial.filter((d) => d.fecha >= desde && d.fecha <= hasta)),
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
  marcar: () => jest.mocked(libComidas.marcarFavorito),
  desmarcar: () => jest.mocked(libComidas.desmarcarFavorito),
  guardar: () => jest.mocked(libComidas.guardarComida),
  cargar: () => jest.mocked(libComidas.cargarComidaGuardada),
  borrar: () => jest.mocked(libComidas.borrarComidaGuardada),
  copiarComida: () => jest.mocked(libComidas.copiarComida),
  copiarDia: () => jest.mocked(libComidas.copiarDia),
  dias: () => jest.mocked(libHistorial.traerDiasNutricion),
};

const HOY = hoyIso();
const AYER = sumarDias(HOY, -1);
const SEMANA = semanaDe(HOY);

const meta = (tipoDia: MetaDeLaApp["tipoDia"], kcal: number): MetaDeLaApp => ({
  vigenteDesde: "2020-01-01",
  tipoDia,
  kcal,
  proteinasG: 120,
  carbohidratosG: 250,
  grasasG: 56,
  aguaMl: null,
  objetivo: "mantener",
  origen: "calculada",
  parametros: null,
});

let n = 0;
const item = (momento: ItemDiario["momento"], nombre: string, kcal: number): ItemDiario => ({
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
});

const dia = (fecha: string, kcal: number) => ({ fecha, kcal, proteinasG: 100, carbohidratosG: 200, grasasG: 50 });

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
      "nutricion/historial": HistorialNutricion,
    },
    { initialUrl: url },
  );

beforeEach(() => {
  jest.clearAllMocks();
  reiniciarBorrados();
  mostrarAvisoNutricion(null);
  mockDatos.red = true;
  mockDatos.metas = [meta("todos", 2000)];
  mockDatos.entrenamientos = [];
  mockDatos.dias = {};
  mockDatos.catalogo = [];
  mockDatos.favoritos = [];
  mockDatos.marcados = new Set();
  mockDatos.comidas = [];
  mockDatos.historial = [];
});

describe("Requirement: Favoritos", () => {
  it("Marcar un favorito — la estrella lo marca y aparece en Agregar", async () => {
    mockDatos.catalogo = [
      { id: "granola", nombre: "Granola", marca: null, fuente: "usda", kcal100g: 400, proteinas100g: 10, carbohidratos100g: 60, grasas100g: 12, porciones: [] },
    ];
    await abrir(`/nutricion/alimento?fecha=${HOY}&momento=desayuno&alimentoId=granola`);
    const estrella = await screen.findByRole("button", { name: "Marcar como favorito" });
    await waitFor(() => expect(estrella.props.accessibilityState).toMatchObject({ disabled: false }));
    await fireEvent.press(estrella);
    await waitFor(() => expect(lib.marcar()).toHaveBeenCalledWith("norte", { alimentoId: "granola" }));
    expect(await screen.findByRole("button", { name: "Quitar de favoritos" })).toBeTruthy();
  });

  it("Desmarcar — la estrella lo quita", async () => {
    mockDatos.catalogo = [
      { id: "granola", nombre: "Granola", marca: null, fuente: "usda", kcal100g: 400, proteinas100g: 10, carbohidratos100g: 60, grasas100g: 12, porciones: [] },
    ];
    mockDatos.marcados.add("granola");
    await abrir(`/nutricion/alimento?fecha=${HOY}&momento=desayuno&alimentoId=granola`);
    await fireEvent.press(await screen.findByRole("button", { name: "Quitar de favoritos" }));
    await waitFor(() => expect(lib.desmarcar()).toHaveBeenCalledWith("norte", { alimentoId: "granola" }));
  });

  it("Favoritos en Agregar — aparecen antes de los recientes", async () => {
    mockDatos.favoritos = [
      { tipo: "alimento", id: "granola", nombre: "Granola", kcal100g: 400, proteinas100g: 10, carbohidratos100g: 60, grasas100g: 12, porciones: [] },
      { tipo: "receta", id: "budin", nombre: "Budín de avena", gramosPorcion: 80, kcal: 250 },
    ];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    const lista = await screen.findByTestId("favoritos");
    expect(within(lista).getByText("Granola")).toBeTruthy();
    expect(within(lista).getByText("Budín de avena")).toBeTruthy();
  });
});

describe("Requirement: Guardar una comida", () => {
  it("Guardar el desayuno — con el nombre elegido", async () => {
    mockDatos.dias[HOY] = [item("desayuno", "Yogur", 120), item("desayuno", "Granola", 200)];
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByRole("button", { name: "Más acciones de Desayuno" }));
    await fireEvent.press(screen.getByTestId("opcion-guardar"));
    const campo = await screen.findByTestId("nombre-comida");
    expect(campo.props.value).toBe("Desayuno de siempre");
    await fireEvent.changeText(campo, "Desayuno de semana");
    await fireEvent.press(screen.getByTestId("confirmar-guardar-comida"));
    await waitFor(() => expect(lib.guardar()).toHaveBeenCalledWith("norte", HOY, "desayuno", "Desayuno de semana"));
    expect(await screen.findByTestId("aviso-nutricion-texto")).toHaveTextContent('Guardaste "Desayuno de semana"');
  });
});

describe("Requirement: Cargar una comida guardada", () => {
  it("Cargar en el desayuno de hoy — con un toque y vuelve al diario con el aviso", async () => {
    mockDatos.comidas = [{ id: "cg1", nombre: "Desayuno de semana", items: 3, kcal: 420, nombres: ["Yogur", "Granola", "Banana"] }];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    expect(await screen.findByText("3 ítems · 420 kcal")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Cargar Desayuno de semana" }));
    await waitFor(() => expect(lib.cargar()).toHaveBeenCalledWith("norte", "cg1", HOY, "desayuno"));
    expect(await screen.findByTestId("aviso-nutricion-texto")).toHaveTextContent('Cargaste "Desayuno de semana" (3 ítems)');
  });

  it("Un alimento ya no está — carga el resto y avisa cuál no", async () => {
    mockDatos.comidas = [{ id: "cg1", nombre: "Desayuno de semana", items: 3, kcal: 420, nombres: ["Yogur", "Granola casera", "Banana"] }];
    lib.cargar().mockResolvedValueOnce({ ok: true, dato: { agregados: 2, omitidos: ["Granola casera"] } });
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    await fireEvent.press(await screen.findByRole("button", { name: "Cargar Desayuno de semana" }));
    expect(await screen.findByTestId("aviso-nutricion-detalle")).toHaveTextContent('No cargamos "Granola casera" porque ya no está disponible.');
    expect(screen.getByTestId("aviso-nutricion-texto")).toHaveTextContent(/(2 ítems)/);
  });
});

describe("Requirement: Renombrar y borrar comidas guardadas", () => {
  it("Borrar una comida guardada — confirma y deja de aparecer", async () => {
    mockDatos.comidas = [{ id: "cg1", nombre: "Desayuno de semana", items: 3, kcal: 420, nombres: ["Yogur", "Granola", "Banana"] }];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    await fireEvent.press(await screen.findByTestId("comida-guardada-cg1"));
    await fireEvent.press(await screen.findByTestId("borrar-comida"));
    const dialogo = await screen.findByTestId("dialogo");
    expect(within(dialogo).getByText('¿Borrar "Desayuno de semana"?')).toBeTruthy();
    await fireEvent.press(within(dialogo).getByRole("button", { name: "Borrar" }));
    await waitFor(() => expect(lib.borrar()).toHaveBeenCalledWith("cg1"));
    await waitFor(() => expect(screen.queryByTestId("comidas-guardadas")).toBeNull());
  });
});

describe("Requirement: Sin conexión en favoritos y comidas guardadas", () => {
  it("Cargar sin conexión — el botón está deshabilitado", async () => {
    mockDatos.red = false;
    mockDatos.comidas = [{ id: "cg1", nombre: "Desayuno de semana", items: 3, kcal: 420, nombres: [] }];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=desayuno`);
    const boton = await screen.findByRole("button", { name: "Cargar Desayuno de semana" });
    await waitFor(() => expect(boton.props.accessibilityState).toMatchObject({ disabled: true }));
    expect(lib.cargar()).not.toHaveBeenCalled();
  });
});

describe("Requirement: Copiar una comida", () => {
  it("Copiar la cena de ayer al almuerzo de hoy", async () => {
    mockDatos.dias[AYER] = [item("cena", "Milanesa", 600), item("cena", "Puré", 250)];
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByTestId("dia-anterior"));
    await fireEvent.press(await screen.findByRole("button", { name: "Más acciones de Cena" }));
    await fireEvent.press(screen.getByTestId("opcion-copiar"));
    const hoja = await screen.findByTestId("hoja-copiar");
    await fireEvent.press(within(hoja).getByRole("checkbox", { name: "Almuerzo" }));
    await fireEvent.press(within(hoja).getByTestId("confirmar-copia"));
    await waitFor(() =>
      expect(lib.copiarComida()).toHaveBeenCalledWith("norte", { fecha: AYER, momento: "cena" }, { fecha: HOY, momento: "almuerzo" }),
    );
    expect(await screen.findByTestId("aviso-nutricion-texto")).toHaveTextContent("Copiaste 2 ítems en Almuerzo de hoy");
    expect(screen.getByTestId("dia-elegido")).toHaveTextContent("Hoy");
  });

  it("Alimento dado de baja — copia el resto y lo nombra", async () => {
    mockDatos.dias[AYER] = [item("cena", "Milanesa", 600), item("cena", "Puré", 250)];
    lib.copiarComida().mockResolvedValueOnce({ ok: true, dato: { agregados: 1, omitidos: ["Puré"] } });
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByTestId("dia-anterior"));
    await fireEvent.press(await screen.findByRole("button", { name: "Más acciones de Cena" }));
    await fireEvent.press(screen.getByTestId("opcion-copiar"));
    await fireEvent.press(await screen.findByTestId("confirmar-copia"));
    expect(await screen.findByTestId("aviso-nutricion-detalle")).toHaveTextContent('No copiamos "Puré" porque ya no está disponible.');
  });
});

describe("Requirement: Copiar un día", () => {
  it("Copiar ayer a hoy", async () => {
    mockDatos.dias[AYER] = [item("desayuno", "Café", 80), item("almuerzo", "Arroz", 400), item("cena", "Pollo", 500)];
    await abrir("/nutricion");
    await fireEvent.press(await screen.findByTestId("dia-anterior"));
    await fireEvent.press(await screen.findByTestId("copiar-dia"));
    const hoja = await screen.findByTestId("hoja-copiar");
    expect(within(hoja).getByText(/Desayuno, Almuerzo y Cena · 3 ítems · 980 kcal/)).toBeTruthy();
    await fireEvent.press(within(hoja).getByTestId("confirmar-copia"));
    await waitFor(() => expect(lib.copiarDia()).toHaveBeenCalledWith("norte", AYER, HOY));
  });

  it("Día sin comidas — no ofrece copiarlo", async () => {
    await abrir("/nutricion");
    expect(await screen.findByTestId("momento-desayuno")).toBeTruthy();
    expect(screen.queryByTestId("copiar-dia")).toBeNull();
    expect(screen.queryByTestId("mas-desayuno")).toBeNull();
  });
});

describe("Requirement: Sin conexión al copiar", () => {
  it("Copiar sin conexión — no está disponible", async () => {
    mockDatos.red = false;
    mockDatos.dias[HOY] = [item("desayuno", "Café", 80)];
    await abrir("/nutricion");
    const enlace = await screen.findByTestId("copiar-dia");
    await waitFor(() => expect(enlace.props.accessibilityState).toMatchObject({ disabled: true }));
  });
});

describe("Requirement: Semana y mes", () => {
  it("Semana actual — muestra los días hasta hoy con su meta y el promedio", async () => {
    mockDatos.historial = [dia(HOY, 1800)];
    await abrir("/nutricion/historial");
    expect(await screen.findByTestId("titulo-periodo")).toHaveTextContent("Esta semana");
    expect(await screen.findByTestId("promedio-kcal")).toHaveTextContent("1.800");
    expect(screen.getByTestId(`dia-${HOY}`)).toBeTruthy();
    expect(within(screen.getByTestId(`dia-${HOY}`)).getByText("de 2.000")).toBeTruthy();
    expect(lib.dias()).toHaveBeenCalledWith("norte", SEMANA.desde, SEMANA.hasta);
  });

  it("Meta según el entreno — el día de entreno usa su meta", async () => {
    mockDatos.metas = [meta("entreno", 2200), meta("descanso", 1900)];
    mockDatos.entrenamientos = [{ inicio: new Date().toISOString() }];
    mockDatos.historial = [dia(HOY, 2100)];
    await abrir("/nutricion/historial");
    const fila = await screen.findByTestId(`dia-${HOY}`);
    expect(within(fila).getByText("de 2.200")).toBeTruthy();
    expect(within(fila).getByText("Día de entreno")).toBeTruthy();
  });

  it("Período siguiente — no se puede pasar de la semana actual, sí volver", async () => {
    await abrir("/nutricion/historial");
    const siguiente = await screen.findByTestId("periodo-siguiente");
    expect(siguiente.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId("periodo-anterior"));
    expect(await screen.findByTestId("titulo-periodo")).toHaveTextContent("Semana pasada");
    expect(screen.getByTestId("periodo-siguiente").props.accessibilityState).toMatchObject({ disabled: false });
  });

  it("Abrir un día — lleva al diario de ese día", async () => {
    const lunesPasado = sumarDias(SEMANA.desde, -7);
    mockDatos.historial = [dia(lunesPasado, 1500)];
    await abrir("/nutricion/historial");
    await fireEvent.press(await screen.findByTestId("periodo-anterior"));
    await fireEvent.press(await screen.findByTestId(`dia-${lunesPasado}`));
    expect(await screen.findByTestId("dia-elegido")).not.toHaveTextContent("Hoy");
    expect(screen.getByTestId("dia-elegido")).toHaveTextContent(lunesPasado === AYER ? "Ayer" : /Lunes/);
  });
});

describe("Requirement: Promedios", () => {
  it("Días sin registro — el promedio cuenta solo los días con registro", async () => {
    const lunesPasado = sumarDias(SEMANA.desde, -7);
    mockDatos.historial = [dia(lunesPasado, 1800), dia(sumarDias(lunesPasado, 2), 2200)];
    await abrir("/nutricion/historial");
    await fireEvent.press(await screen.findByTestId("periodo-anterior"));
    expect(await screen.findByTestId("dias-con-registro")).toHaveTextContent("2 de 7 días con registro");
    expect(screen.getByTestId("promedio-kcal")).toHaveTextContent("2.000");
  });

  it("Sin registros — muestra el estado vacío", async () => {
    await abrir("/nutricion/historial");
    expect(await screen.findByTestId("historial-vacio")).toBeTruthy();
    expect(screen.getByText("Sin registros esta semana")).toBeTruthy();
  });
});

describe("Requirement: Sin conexión en el historial", () => {
  it("Abrir sin conexión — avisa y permite reintentar", async () => {
    mockDatos.red = false;
    lib.dias().mockRejectedValue(new Error("Failed to fetch"));
    await abrir("/nutricion/historial");
    expect(await screen.findByTestId("historial-error")).toBeTruthy();
    expect(await screen.findByText("Sin conexión")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeTruthy();
  });
});
