import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import LayoutNutricion from "@/app/nutricion/_layout";
import DetalleComida from "@/app/nutricion/comida";
import MisComidas from "@/app/nutricion/mis-comidas";
import { AccesoMisComidas } from "@/componentes/nutricion/Galeria";
import { invalidarDia } from "@/estado/diario";
import { hoyIso, sumarDias } from "@/lib/fecha";
import * as lib from "@/lib/galeria-comidas";
import { AparienciaProvider } from "@/tema/apariencia";

// Galería "Mis comidas" (C-30) con el router real. La red (lib/galeria-comidas) se reemplaza por
// dobles; el armado de las comidas, la agrupación y las reglas de @app/shared son las reales.

const mockDatos: { red: boolean; consentido: boolean; filas: unknown[]; escala: number } = { red: true, consentido: true, filas: [], escala: 1 };

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/estado/red", () => ({ useHayRed: () => mockDatos.red }));
jest.mock("@/estado/ejercicios", () => ({ useContextoEjercicios: () => ({ gimnasioId: "norte", usuarioId: "yo" }) }));
jest.mock("@/estado/consentimientos", () => ({
  useConsentimientos: () => ({ legal: {}, vigente: () => (mockDatos.consentido ? { tipo: "registro_nutricional" } : undefined) }),
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({ preferencias: { unidadPeso: "kg", tema: "oscuro", escala: mockDatos.escala, entrenosVisibles: false }, perfil: null, cambiar: () => {} }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({ nombre: "Cadena Norte", colorAcento: "#ff7a3d", servicio: "activo", membresia: "activa", cadena: { id: "norte", colorAcento: null, roles: ["socio"], sedes: [] } }),
}));
type mockLib = typeof import("@/lib/galeria-comidas");
jest.mock("@/lib/galeria-comidas", () => {
  const real = jest.requireActual<mockLib>("@/lib/galeria-comidas");
  const comidas = () => (mockDatos.filas as Parameters<mockLib["comidaDesdeServidor"]>[0][]).map(real.comidaDesdeServidor);
  return {
    ...real,
    traerComidas: jest.fn(async (_g: string, _u: string, f: Parameters<mockLib["traerComidas"]>[2]) =>
      comidas().filter((c) => (!f.momento || c.momento === f.momento) && (!f.rango || (c.fecha >= f.rango.desde && c.fecha <= f.rango.hasta))),
    ),
    traerComida: jest.fn(async (id: string) => comidas().find((c) => c.id === id) ?? null),
    guardarHoraYNota: jest.fn(async () => ({ ok: true })),
    borrarFotoDeComida: jest.fn(async () => ({ ok: true })),
    urlsDeFotos: jest.fn(async (rutas: string[]) => Object.fromEntries(rutas.map((r) => [r, `https://fotos.test/${r}`]))),
  };
});

const HOY = hoyIso();
const fila = (id: string, extra: Partial<lib.FilaComidaGaleria> = {}): lib.FilaComidaGaleria => ({
  id,
  fecha_local: HOY,
  momento: "almuerzo",
  hora_local: null,
  nota: null,
  creado_en: `${sumarDias(HOY, -40)}T12:00:00`,
  item_registro_comida: [
    { id: `${id}-1`, nombre: "Milanesa de carne", kcal: 461, proteinas_g: 38, carbohidratos_g: 20, grasas_g: 25, alimento_id: null, receta_id: null, porcion_id: null, cantidad_porciones: null, gramos: 150, origen: "manual", creado_en: "2026-12-14T12:00:00Z", porcion_alimento: null },
  ],
  foto_comida: [],
  ...extra,
});
const conFoto = { foto_comida: [{ id: "f1", storage_path: "yo/norte/f1.jpg" }] };

const rutas = {
  _layout: () => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
      <AparienciaProvider tema="oscuro" escala={mockDatos.escala as 1} colorAcento={null}>
        <Slot />
      </AparienciaProvider>
    </QueryClientProvider>
  ),
  "(tabs)/nutricion": AccesoMisComidas,
  "nutricion/_layout": LayoutNutricion,
  "nutricion/mis-comidas": MisComidas,
  "nutricion/comida": DetalleComida,
};

const GALERIA = "/nutricion/mis-comidas";
const tocar = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const escribir = async (testID: string, texto: string) => fireEvent.changeText(await screen.findByTestId(testID), texto);
const deshabilitado = (testID: string) => screen.getByTestId(testID).props.accessibilityState?.disabled === true;

beforeEach(() => {
  jest.clearAllMocks();
  mockDatos.red = true;
  mockDatos.consentido = true;
  mockDatos.escala = 1;
  mockDatos.filas = [
    fila("c1", { ...conFoto, hora_local: "13:05:00" }),
    fila("c2", { fecha_local: sumarDias(HOY, -1), momento: "cena", nota: "Cumple de Ana" }),
  ];
});

describe("Acceso", () => {
  it("se entra desde Nutrición", async () => {
    await renderRouter(rutas, { initialUrl: "/nutricion" });
    await tocar("ir-mis-comidas");
    expect(await screen.findByTestId("comida-c1")).toBeTruthy();
  });

  it("sin registro_nutricional no muestra comidas y vuelve a Nutrición", async () => {
    mockDatos.consentido = false;
    await renderRouter(rutas, { initialUrl: GALERIA });
    expect(await screen.findByTestId("ir-mis-comidas")).toBeTruthy();
    expect(lib.traerComidas).not.toHaveBeenCalled();
  });
});

describe("Grilla", () => {
  it("agrupa por día, con foto o sin ella, y marca la que tiene nota", async () => {
    await renderRouter(rutas, { initialUrl: GALERIA });
    expect(await screen.findByText("Hoy")).toBeTruthy();
    expect(screen.getByText("Ayer")).toBeTruthy();
    expect(await screen.findByTestId("foto-yo/norte/f1.jpg")).toBeTruthy();
    expect(screen.getByTestId("sin-foto-c2")).toBeTruthy();
    expect(screen.getByTestId("nota-c2")).toBeTruthy();
    expect(screen.getByText("13:05")).toBeTruthy();
    expect(screen.getByLabelText("Almuerzo, a las 13:05, Milanesa de carne, 461 kcal, 38 gramos de proteínas, 20 de carbohidratos y 25 de grasas")).toBeTruthy();
  });

  it.each([[1, 2], [1.3, 1]])("con el texto a escala %s muestra %s por fila", async (escala, porFila) => {
    mockDatos.escala = escala;
    mockDatos.filas = [fila("c1"), fila("c4", { momento: "cena" })];
    await renderRouter(rutas, { initialUrl: GALERIA });
    const renglon = (await screen.findByTestId("comida-c1")).parent!;
    expect(within(renglon).queryAllByTestId(/^comida-c/)).toHaveLength(porFila);
  });

  it("combina el filtro de comida con el de fechas y permite quitarlos", async () => {
    await renderRouter(rutas, { initialUrl: GALERIA });
    await tocar("filtro-cena");
    await waitFor(() => expect(screen.queryByTestId("comida-c1")).toBeNull());
    await tocar("filtro-fechas");
    await tocar("fechas-rango");
    await escribir("fecha-desde", sumarDias(HOY, -9).split("-").reverse().join(""));
    await escribir("fecha-hasta", sumarDias(HOY, -5).split("-").reverse().join(""));
    await tocar("ver-comidas");
    expect(await screen.findByTestId("sin-resultados")).toBeTruthy();
    expect(lib.traerComidas).toHaveBeenLastCalledWith("norte", "yo", { rango: { desde: sumarDias(HOY, -9), hasta: sumarDias(HOY, -5) }, momento: "cena" }, 0);
    await tocar("quitar-filtros");
    expect(await screen.findByTestId("comida-c1")).toBeTruthy();
  });

  it("un rango al revés no se puede aplicar", async () => {
    await renderRouter(rutas, { initialUrl: GALERIA });
    await tocar("filtro-fechas");
    await tocar("fechas-rango");
    await escribir("fecha-desde", sumarDias(HOY, -1).split("-").reverse().join(""));
    await escribir("fecha-hasta", sumarDias(HOY, -5).split("-").reverse().join(""));
    expect(await screen.findByText('"Desde" no puede ser posterior a "Hasta".')).toBeTruthy();
    expect(deshabilitado("ver-comidas")).toBe(true);
  });

  it("sin ninguna comida ofrece registrar una y no muestra filtros", async () => {
    mockDatos.filas = [];
    await renderRouter(rutas, { initialUrl: GALERIA });
    expect(await screen.findByTestId("galeria-vacia")).toBeTruthy();
    expect(screen.queryByTestId("filtro-fechas")).toBeNull();
    await tocar("registrar-comida");
    expect(await screen.findByTestId("ir-mis-comidas")).toBeTruthy();
  });

  it("si la carga falla permite reintentar", async () => {
    jest.mocked(lib.traerComidas).mockRejectedValueOnce(new Error("boom"));
    await renderRouter(rutas, { initialUrl: GALERIA });
    await tocar("reintentar");
    expect(await screen.findByTestId("comida-c1")).toBeTruthy();
  });

  it("una imagen que falla pide una URL nueva una vez y después deja el ícono", async () => {
    await renderRouter(rutas, { initialUrl: GALERIA });
    const imagen = await screen.findByTestId("foto-yo/norte/f1.jpg");
    jest.mocked(lib.urlsDeFotos).mockResolvedValueOnce({ "yo/norte/f1.jpg": "https://fotos.test/nueva" });
    await act(async () => void fireEvent(imagen, "error", { nativeEvent: { error: "vencida" } }));
    await waitFor(() => expect(lib.urlsDeFotos).toHaveBeenCalledTimes(2));
    const nueva = await screen.findByTestId("foto-yo/norte/f1.jpg");
    await act(async () => void fireEvent(nueva, "error", { nativeEvent: { error: "vencida" } }));
    expect(await screen.findByTestId("sin-imagen-yo/norte/f1.jpg")).toBeTruthy();
    expect(lib.urlsDeFotos).toHaveBeenCalledTimes(2);
  });

  it("una comida editada o nueva en el diario invalida la galería", () => {
    const cliente = new QueryClient();
    cliente.setQueryData(["galeria-comidas", "norte", "yo", null, null, null], { pages: [], pageParams: [] });
    cliente.setQueryData(["comida-galeria", "norte", "yo", "c1"], null);
    invalidarDia(cliente, "norte", "yo", HOY);
    expect(cliente.getQueryCache().getAll().map((q) => q.state.isInvalidated)).toEqual([true, true]);
    cliente.clear();
  });
});

describe("Detalle", () => {
  const detalle = (id: string) => `/nutricion/comida?id=${id}`;

  it("muestra totales, hora, nota y alimentos", async () => {
    await renderRouter(rutas, { initialUrl: detalle("c2") });
    expect((await screen.findByTestId("comida-nota")).props.children).toBe("Cumple de Ana");
    expect(screen.getByTestId("comida-hora").props.children).toBe("Sin hora");
    expect(screen.getByText("Milanesa de carne")).toBeTruthy();
    expect(screen.getByText("461 kcal")).toBeTruthy();
    expect(screen.queryByTestId("borrar-foto")).toBeNull();
  });

  it("sin hora cargada muestra la de registro y lo aclara", async () => {
    mockDatos.filas = [fila("c3", { creado_en: `${HOY}T09:30:00` })];
    await renderRouter(rutas, { initialUrl: detalle("c3") });
    expect((await screen.findByTestId("comida-hora")).props.children).toBe("9:30");
    expect(screen.getByText("Es la hora en que la cargaste")).toBeTruthy();
  });

  it("una hora imposible no se puede guardar", async () => {
    await renderRouter(rutas, { initialUrl: detalle("c2") });
    await tocar("editar-hora-nota");
    await escribir("campo-hora", "2575");
    expect(await screen.findByText("Escribí una hora entre 00:00 y 23:59")).toBeTruthy();
    expect(deshabilitado("guardar-hora-nota")).toBe(true);
  });

  it("guarda la hora y la nota en una sola vez y cierra la hoja", async () => {
    await renderRouter(rutas, { initialUrl: detalle("c2") });
    await tocar("editar-hora-nota");
    await escribir("campo-hora", "2130");
    await escribir("campo-nota", "");
    await tocar("guardar-hora-nota");
    await waitFor(() => expect(screen.queryByTestId("hoja-hora-nota")).toBeNull());
    expect(lib.guardarHoraYNota).toHaveBeenCalledWith("c2", { hora: "21:30", nota: null });
    expect(lib.traerComida).toHaveBeenCalledTimes(2);
  });

  it("si no se puede guardar, avisa y no pierde lo escrito", async () => {
    jest.mocked(lib.guardarHoraYNota).mockResolvedValueOnce({ ok: false, codigo: "SIN_CONEXION", mensaje: "No hay conexión." });
    await renderRouter(rutas, { initialUrl: detalle("c2") });
    await tocar("editar-hora-nota");
    await escribir("campo-nota", "Con ensalada");
    await tocar("guardar-hora-nota");
    expect(await screen.findByTestId("error-hora-nota")).toBeTruthy();
    expect(screen.getByTestId("campo-nota").props.value).toBe("Con ensalada");
  });

  it("borra la foto recién al confirmar", async () => {
    await renderRouter(rutas, { initialUrl: detalle("c1") });
    await tocar("borrar-foto");
    expect(lib.borrarFotoDeComida).not.toHaveBeenCalled();
    await tocar("cancelar-borrado");
    expect(lib.borrarFotoDeComida).not.toHaveBeenCalled();
    await tocar("borrar-foto");
    mockDatos.filas = [fila("c1", { hora_local: "13:05:00" })];
    await tocar("confirmar-borrar-foto");
    await waitFor(() => expect(screen.queryByTestId("borrar-foto")).toBeNull());
    expect(lib.borrarFotoDeComida).toHaveBeenCalledWith("f1", "yo/norte/f1.jpg");
    expect(screen.getByText("Milanesa de carne")).toBeTruthy();
  });

  it("si la comida ya no está, lo dice y deja volver", async () => {
    await renderRouter(rutas, { initialUrl: detalle("no-existe") });
    expect(await screen.findByTestId("comida-no-esta")).toBeTruthy();
    await tocar("volver-galeria");
    expect(await screen.findByTestId("comida-c1")).toBeTruthy();
  });

  it("sin conexión no deja editar ni borrar", async () => {
    mockDatos.red = false;
    await renderRouter(rutas, { initialUrl: detalle("c1") });
    expect(await screen.findByTestId("sin-conexion")).toBeTruthy();
    expect(deshabilitado("editar-hora-nota")).toBe(true);
    expect(deshabilitado("borrar-foto")).toBe(true);
  });

  it("lleva al diario de ese día", async () => {
    await renderRouter(rutas, { initialUrl: detalle("c2") });
    await tocar("ver-dia");
    expect(screen).toHavePathnameWithParams(`/nutricion?fecha=${sumarDias(HOY, -1)}`);
  });
});
