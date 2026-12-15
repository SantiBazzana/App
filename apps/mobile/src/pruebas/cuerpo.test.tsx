import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, screen, waitFor } from "@testing-library/react-native";
import { Slot } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import Cuerpo from "@/app/cuerpo";
import { TarjetaCuerpo } from "@/componentes/cuerpo/Tarjeta";
import * as lib from "@/lib/cuerpo";
import { AparienciaProvider } from "@/tema/apariencia";

// Cuerpo (C-34) con el router real. La red (lib/cuerpo) se reemplaza por dobles; el armado de series,
// variaciones y validaciones son los reales de @app/shared.

const mockDatos: {
  red: boolean;
  consentido: boolean;
  fecha: string | null;
  tutor: string | null;
  datos: lib.DatosCuerpo | "error";
  unidad: "kg" | "lb";
} = { red: true, consentido: true, fecha: "1990-05-10", tutor: null, datos: { mediciones: [], valoresDeZona: [], zonas: [], fotos: [] }, unidad: "kg" };
const mockOtorgar = jest.fn(async () => ({ ok: true }));

jest.mock("@/lib/supabase", () => ({ supabase: {} }));
jest.mock("@/estado/red", () => ({ useHayRed: () => mockDatos.red }));
jest.mock("@/estado/ejercicios", () => ({ useContextoEjercicios: () => ({ gimnasioId: "norte", usuarioId: "yo" }) }));
jest.mock("@/estado/consentimientos", () => ({
  useConsentimientos: () => {
    const edad = { fechaNacimiento: mockDatos.fecha, tutorAutorizadoEn: mockDatos.tutor };
    const menor = !!mockDatos.fecha && mockDatos.fecha > "2008-12-15" && !mockDatos.tutor;
    return {
      vigente: (tipo: string) => (tipo === "medidas_corporales" && mockDatos.consentido ? { tipo } : undefined),
      otorgar: mockOtorgar,
      edad,
      nutricionBloqueada: menor,
      faltaFechaNacimiento: !mockDatos.fecha,
    };
  },
}));
jest.mock("@/estado/preferencias", () => ({
  usePreferencias: () => ({ preferencias: { unidadPeso: mockDatos.unidad, tema: "oscuro", escala: 1, entrenosVisibles: false }, perfil: null, cambiar: () => {} }),
}));
jest.mock("@/estado/cadena-de-la-app", () => ({
  useCadenaDeLaApp: () => ({ nombre: "Cadena Norte", servicio: "activo", membresia: "activa", cadena: { id: "norte", colorAcento: null, roles: ["socio"], sedes: [] } }),
}));
jest.mock("@/lib/cuerpo", () => {
  const real = jest.requireActual<typeof import("@/lib/cuerpo")>("@/lib/cuerpo");
  return {
    ...real,
    traerCuerpo: jest.fn(async () => {
      if (mockDatos.datos === "error") throw new Error("falló");
      return mockDatos.datos;
    }),
    guardarMedicion: jest.fn(async () => ({ ok: true })),
    borrarMedicion: jest.fn(async () => ({ ok: true })),
    urlsDeFotosProgreso: jest.fn(async (rutas: string[]) => Object.fromEntries(rutas.map((r) => [r, `https://fotos.test/${r}`]))),
  };
});

const medicion = (id: string, fecha: string, extra: Partial<lib.DatosCuerpo["mediciones"][number]> = {}): lib.DatosCuerpo["mediciones"][number] => ({
  id,
  fecha,
  peso_kg: null,
  grasa_pct: null,
  cintura_cm: null,
  cadera_cm: null,
  brazo_cm: null,
  pierna_cm: null,
  nota: null,
  ...extra,
});
const vacio = (): lib.DatosCuerpo => ({ mediciones: [], valoresDeZona: [], zonas: [], fotos: [] });
const conPesos = (): lib.DatosCuerpo => ({
  ...vacio(),
  mediciones: [medicion("m1", "2026-12-01", { peso_kg: 80 }), medicion("m2", "2026-12-14", { peso_kg: 79.2, cintura_cm: 78 })],
});

const rutas = {
  _layout: () => (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
      <AparienciaProvider tema="oscuro" escala={1} colorAcento={null}>
        <Slot />
      </AparienciaProvider>
    </QueryClientProvider>
  ),
  cuerpo: Cuerpo,
  "cuerpo-comparar": () => null,
  progreso: () => <TarjetaCuerpo />,
};

const tocar = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const escribir = async (testID: string, texto: string) => fireEvent.changeText(await screen.findByTestId(testID), texto);

beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockDatos, { red: true, consentido: true, fecha: "1990-05-10", tutor: null, datos: vacio(), unidad: "kg" });
});

describe("Tarjeta Cuerpo en Progreso", () => {
  it("sin consentimiento invita a activarlo y no pide datos", async () => {
    mockDatos.consentido = false;
    await renderRouter(rutas, { initialUrl: "/progreso" });
    expect(await screen.findByText("Activalo para empezar a guardarlas.")).toBeTruthy();
    expect(lib.traerCuerpo).not.toHaveBeenCalled();
  });

  it("con peso muestra el último y la variación contra el anterior", async () => {
    mockDatos.datos = conPesos();
    await renderRouter(rutas, { initialUrl: "/progreso" });
    expect(await screen.findByText("79,2 kg · 14/12/2026")).toBeTruthy();
    expect(screen.getByTestId("cuerpo-variacion")).toHaveTextContent("-0,8 kg contra el peso anterior");
  });

  it("sin mediciones lo dice", async () => {
    await renderRouter(rutas, { initialUrl: "/progreso" });
    expect(await screen.findByText("Todavía no cargaste medidas.")).toBeTruthy();
  });

  it("en libras muestra el peso convertido", async () => {
    mockDatos.datos = conPesos();
    mockDatos.unidad = "lb";
    await renderRouter(rutas, { initialUrl: "/progreso" });
    expect(await screen.findByText(/174,6 lb/)).toBeTruthy();
  });
});

describe("Consentimiento desde Cuerpo", () => {
  it("lo pide, lo otorga y no pide datos antes", async () => {
    mockDatos.consentido = false;
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("activar-cuerpo");
    expect(mockOtorgar).toHaveBeenCalledWith(["medidas_corporales"]);
    expect(lib.traerCuerpo).not.toHaveBeenCalled();
  });

  it("un menor sin autorización no puede activarlo", async () => {
    mockDatos.consentido = false;
    mockDatos.fecha = "2012-01-01";
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    expect(await screen.findByTestId("aviso-bloqueo")).toBeTruthy();
    expect(screen.getByTestId("activar-cuerpo").props.accessibilityState?.disabled).toBe(true);
  });

  it("sin fecha de nacimiento pide cargarla", async () => {
    mockDatos.consentido = false;
    mockDatos.fecha = null;
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    expect(await screen.findByText(/fecha de nacimiento/)).toBeTruthy();
  });
});

describe("Medidas", () => {
  it("sin mediciones muestra el estado vacío con la acción", async () => {
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    expect(await screen.findByText("Todavía no cargaste medidas")).toBeTruthy();
    expect(screen.getByTestId("nueva-medicion")).toBeTruthy();
  });

  it("con datos muestra el último valor, la variación y el historial", async () => {
    mockDatos.datos = conPesos();
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    expect(await screen.findByTestId("ultimo-valor")).toHaveTextContent("79,2 kg");
    expect(screen.getByTestId("grafico-cuerpo")).toBeTruthy();
    expect(screen.getByTestId("medicion-2026-12-14")).toBeTruthy();
    expect(screen.getByTestId("medicion-2026-12-01")).toBeTruthy();
  });

  it("si falla la carga ofrece reintentar", async () => {
    mockDatos.datos = "error";
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    expect(await screen.findByTestId("aviso-error")).toBeTruthy();
    mockDatos.datos = conPesos();
    await tocar("reintentar");
    expect(await screen.findByTestId("ultimo-valor")).toBeTruthy();
  });

  it("sin conexión y sin datos avisa", async () => {
    mockDatos.red = false;
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    expect(await screen.findByTestId("aviso-sin-conexion")).toBeTruthy();
  });
});

describe("Nueva medición", () => {
  it("sin ningún valor no guarda y lo dice", async () => {
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("nueva-medicion");
    await tocar("guardar-medicion");
    expect(await screen.findByTestId("error-medicion")).toHaveTextContent(/Cargá al menos un valor./);
    expect(lib.guardarMedicion).not.toHaveBeenCalled();
  });

  it("rechaza un valor fuera de rango sin llamar a la base", async () => {
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("nueva-medicion");
    await escribir("campo-peso_kg", "500");
    await tocar("guardar-medicion");
    expect(await screen.findByTestId("error-medicion")).toBeTruthy();
    expect(lib.guardarMedicion).not.toHaveBeenCalled();
  });

  it("guarda con coma decimal y vuelve a leer", async () => {
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("nueva-medicion");
    await escribir("campo-peso_kg", "70,5");
    await escribir("campo-cintura_cm", "80");
    await tocar("guardar-medicion");
    await waitFor(() => expect(lib.guardarMedicion).toHaveBeenCalledTimes(1));
    expect(lib.guardarMedicion).toHaveBeenCalledWith("norte", expect.objectContaining({ peso_kg: 70.5, cintura_cm: 80 }));
    await waitFor(() => expect(lib.traerCuerpo).toHaveBeenCalledTimes(2));
  });

  it("en libras convierte a kilos antes de guardar", async () => {
    mockDatos.unidad = "lb";
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("nueva-medicion");
    await escribir("campo-peso_kg", "154");
    await tocar("guardar-medicion");
    await waitFor(() => expect(lib.guardarMedicion).toHaveBeenCalled());
    const medida = (lib.guardarMedicion as jest.Mock).mock.calls[0]![1] as { peso_kg: number };
    expect(medida.peso_kg).toBeCloseTo(69.853, 2);
  });

  it("muestra el rechazo de la base", async () => {
    (lib.guardarMedicion as jest.Mock).mockResolvedValueOnce({ ok: false, codigo: "CADENA_SUSPENDIDA", mensaje: "El servicio de tu gimnasio está suspendido" });
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("nueva-medicion");
    await escribir("campo-peso_kg", "70");
    await tocar("guardar-medicion");
    expect(await screen.findByTestId("error-medicion")).toHaveTextContent(/suspendido/);
  });

  it("incluye las zonas propias en la hoja y manda su valor", async () => {
    const zona = "c3400000-0000-4000-8000-0000000000a1";
    mockDatos.datos = { ...vacio(), zonas: [{ id: zona, nombre: "Subescapular", tipo: "pliegue", archivada: false }] };
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("nueva-medicion");
    await escribir(`campo-${zona}`, "14,5");
    await tocar("guardar-medicion");
    await waitFor(() => expect(lib.guardarMedicion).toHaveBeenCalled());
    expect((lib.guardarMedicion as jest.Mock).mock.calls[0]![1]).toMatchObject({ zonas: { [zona]: 14.5 } });
  });

  it("editar una fecha permite borrarla con confirmación", async () => {
    mockDatos.datos = conPesos();
    await renderRouter(rutas, { initialUrl: "/cuerpo" });
    await tocar("medicion-2026-12-14");
    await tocar("borrar-medicion");
    fireEvent.press(await screen.findByText("Borrar"));
    await waitFor(() => expect(lib.borrarMedicion).toHaveBeenCalledWith("m2"));
  });
});
