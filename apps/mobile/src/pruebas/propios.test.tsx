import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Nutricion from "@/app/(tabs)/nutricion";
import LayoutNutricion from "@/app/nutricion/_layout";
import Agregar from "@/app/nutricion/agregar";
import DetalleAlimento from "@/app/nutricion/alimento";
import AlimentoPropioPantalla from "@/app/nutricion/alimento-propio";
import DetalleReceta from "@/app/nutricion/detalle-receta";
import MisAlimentos from "@/app/nutricion/mis-alimentos";
import RecetaPantalla from "@/app/nutricion/receta";
import { reiniciarBorrados } from "@/estado/diario";
import * as libDiario from "@/lib/diario";
import type { AlimentoEncontrado, ItemDiario } from "@/lib/diario";
import { hoyIso } from "@/lib/fecha";
import * as libPropios from "@/lib/propios";
import type { AlimentoPropio, RecetaCompleta } from "@/lib/propios";

// Alimentos y recetas propios (C-24) con el router real: un test por escenario de la spec
// alimentos-propios-en-la-app. La red se reemplaza por dobles; los cálculos de @app/shared son los reales.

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

const lib = {
  guardarAlimento: () => jest.mocked(libPropios.guardarAlimentoPropio),
  guardarReceta: () => jest.mocked(libPropios.guardarReceta),
  bajaAlimento: () => jest.mocked(libPropios.darDeBajaAlimento),
  agregar: () => jest.mocked(libDiario.agregarAComida),
  editar: () => jest.mocked(libDiario.editarItem),
};

const HOY = hoyIso();

const alimentoPropio = (id: string, nombre: string, extra: Partial<AlimentoPropio> = {}): AlimentoPropio => ({
  id,
  nombre,
  marca: null,
  kcal100g: 460,
  proteinas100g: 6,
  carbohidratos100g: 66,
  grasas100g: 20,
  fibra100g: null,
  azucares100g: null,
  sodioMg100g: null,
  porcion: { id: `p-${id}`, nombre: "unidad", gramos: 50 },
  ...extra,
});

const tarta: RecetaCompleta = {
  id: "tarta",
  nombre: "Tarta de verdura",
  porciones: 4,
  ingredientes: 2,
  gramosPorcion: 235,
  kcal: 250,
  proteinasG: 10,
  carbohidratosG: 34.6,
  grasasG: 8.5,
  lista: [
    { alimentoId: "masa", nombre: "Tapa de masa para tarta", gramos: 240, kcal100g: 300, proteinas100g: 7, carbohidratos100g: 45, grasas100g: 10 },
    { alimentoId: "acelga", nombre: "Acelga hervida", gramos: 500, kcal100g: 20, proteinas100g: 1.9, carbohidratos100g: 4.1, grasas100g: 0.1 },
  ],
};

const catalogo = (id: string, nombre: string, kcal100g: number): AlimentoEncontrado => ({
  id,
  nombre,
  marca: null,
  fuente: "usda",
  kcal100g,
  proteinas100g: 0,
  carbohidratos100g: 0,
  grasas100g: 0,
  porciones: [],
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
      "nutricion/mis-alimentos": MisAlimentos,
      "nutricion/alimento-propio": AlimentoPropioPantalla,
      "nutricion/receta": RecetaPantalla,
      "nutricion/detalle-receta": DetalleReceta,
    },
    { initialUrl: url },
  );

const escribir = async (testID: string, valor: string) => fireEvent.changeText(screen.getByTestId(testID), valor);

beforeEach(() => {
  jest.clearAllMocks();
  reiniciarBorrados();
  mockDatos.red = true;
  mockDatos.alimentos = [];
  mockDatos.recetas = [];
  mockDatos.catalogo = [];
  mockDatos.dias = {};
});

describe("Requirement: Mis alimentos y recetas", () => {
  it("se entra desde Nutrición, con cuántos hay", async () => {
    mockDatos.alimentos = [alimentoPropio("alfajor", "Alfajor de maicena")];
    mockDatos.recetas = [tarta];
    await abrir("/nutricion");
    expect(await screen.findByText("1 receta · 1 alimento")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("mis-alimentos"));
    expect(await screen.findByTestId("pantalla-mis-alimentos")).toBeTruthy();
    expect(await screen.findByText("Tarta de verdura")).toBeTruthy();
    expect(screen.getByText("4 porciones · 250 kcal por porción")).toBeTruthy();
    expect(screen.getByText("1 unidad · 50 g · 230 kcal")).toBeTruthy();
  });

  it("Sin nada creado — las dos secciones vacías con la explicación y los botones", async () => {
    await abrir("/nutricion/mis-alimentos");
    const recetas = await screen.findByTestId("recetas-vacias");
    expect(within(recetas).getByText("Todavía no tenés recetas")).toBeTruthy();
    expect(within(recetas).getByRole("button", { name: "Crear receta" })).toBeTruthy();
    const alimentos = screen.getByTestId("alimentos-vacios");
    expect(within(alimentos).getByText("Si algo no está en la lista, cargalo con los valores de la etiqueta.")).toBeTruthy();
    expect(within(alimentos).getByRole("button", { name: "Crear alimento" })).toBeTruthy();
  });

  it("Dar de baja un alimento — deja de aparecer en la lista", async () => {
    mockDatos.alimentos = [alimentoPropio("alfajor", "Alfajor de maicena"), alimentoPropio("yogur", "Yogur griego natural")];
    await abrir("/nutricion/mis-alimentos");
    await fireEvent.press(await screen.findByTestId("alimento-propio-alfajor"));
    expect(screen.getByText("Editar alimento")).toBeTruthy();
    expect((await screen.findByTestId("campo-kcal")).props.value).toBe("230");
    await fireEvent.press(screen.getByTestId("dar-de-baja"));
    await waitFor(() => expect(lib.bajaAlimento()).toHaveBeenCalledWith("alfajor"));
    expect(await screen.findByTestId("pantalla-mis-alimentos")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Alfajor de maicena")).toBeNull());
    expect(screen.getByText("Yogur griego natural")).toBeTruthy();
  });
});

describe("Requirement: Alimento propio por porción de referencia", () => {
  it("Valores de la etiqueta — 230 kcal en una unidad de 50 g se guardan como 460 cada 100 g", async () => {
    await abrir("/nutricion/alimento-propio");
    expect(await screen.findByText("Nuevo alimento")).toBeTruthy();
    expect(screen.getByTestId("campo-porcion-gramos").props.value).toBe("100");
    await escribir("campo-nombre", "Alfajor de maicena");
    await escribir("campo-porcion-nombre", "unidad");
    await escribir("campo-porcion-gramos", "50");
    await escribir("campo-kcal", "230");
    await escribir("campo-proteinas", "3");
    await escribir("campo-carbohidratos", "33");
    await escribir("campo-grasas", "10");
    expect(screen.getByTestId("equivalencia")).toHaveTextContent("Cada 100 g: 460 kcal · 6 g prot. · 66 g carb. · 20 g grasas");
    await fireEvent.press(screen.getByTestId("guardar-alimento"));
    await waitFor(() =>
      expect(lib.guardarAlimento()).toHaveBeenCalledWith("norte", {
        nombre: "Alfajor de maicena",
        kcal100g: 460,
        proteinas100g: 6,
        carbohidratos100g: 66,
        grasas100g: 20,
        porcion: { nombre: "unidad", gramos: 50 },
      }),
    );
  });

  it("Fuera de los límites — 100 kcal en 10 g superan 900 kcal cada 100 g y no se guarda", async () => {
    await abrir("/nutricion/alimento-propio");
    await escribir(await screen.findByTestId("campo-nombre").then(() => "campo-nombre"), "Pasta de maní");
    await escribir("campo-porcion-gramos", "10");
    await escribir("campo-kcal", "100");
    await escribir("campo-proteinas", "2,5");
    await escribir("campo-carbohidratos", "2");
    await escribir("campo-grasas", "8,5");
    expect(screen.getByTestId("error-limite")).toHaveTextContent("Son 1.000 kcal cada 100 g y el máximo es 900. Revisá el peso de la porción.");
    expect(screen.getByTestId("guardar-alimento")).toBeDisabled();
    await fireEvent.press(screen.getByTestId("guardar-alimento"));
    expect(lib.guardarAlimento()).not.toHaveBeenCalled();
  });

  it("los campos obligatorios se marcan al guardar", async () => {
    await abrir("/nutricion/alimento-propio");
    await fireEvent.press(await screen.findByTestId("guardar-alimento"));
    expect(await screen.findByText("Escribí un nombre de hasta 120 letras.")).toBeTruthy();
    expect(lib.guardarAlimento()).not.toHaveBeenCalled();
  });
});

describe("Requirement: Aviso de kcal y macros", () => {
  it("Diferencia grande — ve el aviso y puede guardar igual", async () => {
    await abrir("/nutricion/alimento-propio");
    await escribir(await screen.findByTestId("campo-nombre").then(() => "campo-nombre"), "Barrita de cereal");
    await escribir("campo-porcion-gramos", "60");
    await escribir("campo-kcal", "300");
    await escribir("campo-proteinas", "10");
    await escribir("campo-carbohidratos", "20");
    await escribir("campo-grasas", "5");
    expect(screen.getByTestId("aviso-macros")).toHaveTextContent(/darían unas 165 kcal/);
    expect(screen.getByText("Guardar igual")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("guardar-alimento"));
    await waitFor(() => expect(lib.guardarAlimento()).toHaveBeenCalledWith("norte", expect.objectContaining({ kcal100g: 500 })));
  });
});

describe("Requirement: Receta con ingredientes y porciones", () => {
  it("Valores por porción — 400 g de 100 kcal y 200 g de 50 kcal en 4 porciones: 150 g y 125 kcal", async () => {
    mockDatos.catalogo = [catalogo("a", "Alimento A", 100), catalogo("b", "Alimento B", 50)];
    await abrir("/nutricion/receta");
    await escribir(await screen.findByTestId("campo-nombre-receta").then(() => "campo-nombre-receta"), "Guiso");
    for (let i = 0; i < 3; i++) await fireEvent.press(screen.getByTestId("mas-porciones"));
    expect(screen.getByTestId("porciones")).toHaveTextContent("4");
    for (const [id, nombre, gramos] of [["a", "Alimento A", "400"], ["b", "Alimento B", "200"]] as const) {
      await fireEvent.press(screen.getByTestId("agregar-ingrediente"));
      await escribir(await screen.findByTestId("buscar-ingrediente").then(() => "buscar-ingrediente"), nombre);
      await fireEvent.press(await screen.findByTestId(`ingrediente-${id}`));
      await escribir("gramos-ingrediente", gramos);
      await fireEvent.press(screen.getByTestId("agregar-a-receta"));
    }
    const porPorcion = await screen.findByTestId("por-porcion");
    expect(within(porPorcion).getByText("Cada porción · 150 g")).toBeTruthy();
    expect(within(porPorcion).getByTestId("vista-kcal")).toHaveTextContent("125");
    await fireEvent.press(screen.getByTestId("guardar-receta"));
    await waitFor(() =>
      expect(lib.guardarReceta()).toHaveBeenCalledWith("norte", {
        nombre: "Guiso",
        porciones: 4,
        ingredientes: [
          { alimentoId: "a", gramos: 400 },
          { alimentoId: "b", gramos: 200 },
        ],
      }),
    );
  });

  it("Receta sin ingredientes — ve que falta al menos uno y no se guarda", async () => {
    await abrir("/nutricion/receta");
    await escribir(await screen.findByTestId("campo-nombre-receta").then(() => "campo-nombre-receta"), "Vacía");
    await fireEvent.press(screen.getByTestId("guardar-receta"));
    expect(await screen.findByTestId("error-ingredientes")).toHaveTextContent("Agregá al menos un ingrediente.");
    expect(lib.guardarReceta()).not.toHaveBeenCalled();
  });

  it("editar: quitar un ingrediente reemplaza la lista al guardar", async () => {
    mockDatos.recetas = [tarta];
    await abrir("/nutricion/receta?id=tarta");
    expect(screen.getByText("Editar receta")).toBeTruthy();
    expect((await screen.findByTestId("gramos-0")).props.value).toBe("240");
    await fireEvent.press(screen.getByTestId("quitar-1"));
    await fireEvent.press(screen.getByTestId("guardar-receta"));
    await waitFor(() =>
      expect(lib.guardarReceta()).toHaveBeenCalledWith("norte", { id: "tarta", nombre: "Tarta de verdura", porciones: 4, ingredientes: [{ alimentoId: "masa", gramos: 240 }] }),
    );
  });
});

describe("Requirement: Recetas en Agregar", () => {
  it("Agregar una receta — busca \"tarta\", ve primero la receta y agrega 1½ porción: 375 kcal", async () => {
    mockDatos.recetas = [tarta];
    mockDatos.catalogo = [catalogo("tarta-jyq", "Tarta de jamón y queso", 263)];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=cena`);
    await escribir(await screen.findByTestId("buscar-alimento").then(() => "buscar-alimento"), "tarta");
    const recetas = await screen.findByTestId("resultados-recetas");
    expect(within(recetas).getByText("Tarta de verdura")).toBeTruthy();
    expect(within(recetas).getByText("1 porción · 235 g · 250 kcal")).toBeTruthy();
    expect(screen.getByText("Tarta de jamón y queso")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("resultado-receta-tarta"));
    await fireEvent.press(await screen.findByTestId("mas"));
    expect(screen.getByTestId("cantidad")).toHaveTextContent("1½");
    expect(screen.getByTestId("vista-kcal")).toHaveTextContent("375");
    expect(screen.getByTestId("gramos-porcion")).toHaveTextContent(/^352,5 g/);
    await fireEvent.press(screen.getByTestId("guardar-item"));
    await waitFor(() => expect(lib.agregar()).toHaveBeenCalledWith("norte", HOY, "cena", { recetaId: "tarta", cantidadPorciones: 1.5 }));
  });

  it("un ítem de receta del diario abre el detalle de la receta y cambia la cantidad", async () => {
    mockDatos.recetas = [tarta];
    mockDatos.dias[HOY] = [
      {
        id: "i1",
        comidaId: "c1",
        momento: "cena",
        nombre: "Tarta de verdura",
        kcal: 250,
        proteinasG: 10,
        carbohidratosG: 34.6,
        grasasG: 8.5,
        alimentoId: null,
        recetaId: "tarta",
        porcionId: null,
        porcionNombre: null,
        cantidadPorciones: 1,
        gramos: 235,
        origen: "manual",
        creadoEn: "2026-12-07T21:00:00Z",
      },
    ];
    await abrir("/nutricion");
    expect(await screen.findByText("1 porción · 235 g")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: /Tarta de verdura/ }));
    expect(await screen.findByTestId("pantalla-detalle-receta")).toBeTruthy();
    await fireEvent.press(await screen.findByTestId("mas"));
    await fireEvent.press(screen.getByTestId("guardar-item"));
    await waitFor(() => expect(lib.editar()).toHaveBeenCalledWith("i1", { cantidadPorciones: 1.5 }));
  });
});

describe("Requirement: Crear desde Agregar", () => {
  it("Alimento que no está — al guardar ve su detalle con \"Agregar a Merienda\"", async () => {
    mockDatos.catalogo = [{ ...catalogo("nuevo-Alfajor de maicena", "Alfajor de maicena", 460), porciones: [{ id: "p1", nombre: "unidad", gramos: 50 }] }];
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=merienda`);
    await fireEvent.press(await screen.findByTestId("crear-alimento"));
    await escribir(await screen.findByTestId("campo-nombre").then(() => "campo-nombre"), "Alfajor de maicena");
    await escribir("campo-porcion-nombre", "unidad");
    await escribir("campo-porcion-gramos", "50");
    await escribir("campo-kcal", "230");
    await escribir("campo-proteinas", "3");
    await escribir("campo-carbohidratos", "33");
    await escribir("campo-grasas", "10");
    await fireEvent.press(screen.getByTestId("guardar-alimento"));
    expect(await screen.findByTestId("pantalla-alimento")).toBeTruthy();
    expect(await screen.findByText("Agregar a Merienda")).toBeTruthy();
  });

  it("también se puede crear una receta desde Agregar", async () => {
    await abrir(`/nutricion/agregar?fecha=${HOY}&momento=cena`);
    await fireEvent.press(await screen.findByTestId("crear-receta"));
    expect(await screen.findByText("Nueva receta")).toBeTruthy();
  });
});

describe("Requirement: Sin conexión en alimentos y recetas", () => {
  it("Guardar sin conexión — ve el aviso y la receta conserva lo cargado", async () => {
    mockDatos.red = false;
    await abrir("/nutricion/receta");
    await escribir(await screen.findByTestId("campo-nombre-receta").then(() => "campo-nombre-receta"), "Guiso de lentejas");
    expect(await screen.findByTestId("sin-conexion")).toHaveTextContent(/Para guardar hace falta internet/);
    expect(screen.getByTestId("guardar-receta")).toBeDisabled();
    expect(screen.getByTestId("campo-nombre-receta").props.value).toBe("Guiso de lentejas");
    expect(lib.guardarReceta()).not.toHaveBeenCalled();
  });
});
