import AsyncStorage from "@react-native-async-storage/async-storage";
import { versionVigente } from "@app/shared";
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { compartirArchivo } from "@/lib/compartir-archivo";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// C-32 (spec informe-pdf): elegir rango y secciones, generar y compartir el PDF desde la app, con el
// router real. La base y la función se simulan: la función se prueba contra Supabase local.

jest.mock("@/lib/compartir-archivo", () => ({ compartirArchivo: jest.fn(async () => {}) }));

type Fila = { tipo: string; version_texto: string; otorgado_en: string };
type Escucha = (evento: string, sesion: unknown) => void;
const mockEstado: {
  sesion: unknown;
  escuchas: Set<Escucha>;
  servicio: string;
  vigentes: Fila[];
  perfil: { fecha_nacimiento: string | null; tutor_autorizado_en: string | null; entrenos_visibles_entrenador?: boolean };
  actualizaciones: { tabla: string; valores: Record<string, unknown> }[];
  rpcs: { funcion: string; args: Record<string, unknown> }[];
  errorOtorgar: string | null;
  enlaces: Record<string, unknown>[];
  errorCrear: string | null;
  sinRed: boolean;
  tutor: { estado: string; email_enmascarado: string | null; vence_en: string | null; envios_restantes: number };
} = { sesion: null, escuchas: new Set(), servicio: "activo", vigentes: [], perfil: { fecha_nacimiento: null, tutor_autorizado_en: null }, actualizaciones: [], rpcs: [], errorOtorgar: null, enlaces: [], errorCrear: null, sinRed: false, tutor: { estado: "sin_pedido", email_enmascarado: null, vence_en: null, envios_restantes: 3 } };

jest.mock("@/lib/supabase", () => {
  const MEMBRESIA = {
    rol: "socio",
    gimnasio: { id: "norte", slug: "cadena-norte", nombre: "Cadena Norte", nombre_app: null, color_acento: "#ff7a3d" },
    membresia_sede: [{ baja_en: null, sede: { id: "c", nombre: "Centro" } }],
  };
  const consulta = (tabla: string) => {
    const q = {
      select: () => q,
      order: () => q,
      eq: () => q,
      is: () => q,
      in: () => q,
      update: (valores: Record<string, unknown>) => {
        mockEstado.actualizaciones.push({ tabla, valores });
        return q;
      },
      maybeSingle: () =>
        Promise.resolve({
          data: tabla === "perfil_cadena" ? { nombre: "Santiago", apellido: "Socio", unidad_peso: "kg", tema: "oscuro", tamano_texto: 1, entrenos_visibles_entrenador: false, ...mockEstado.perfil } : null,
          error: null,
        }),
      then: (ok: (r: unknown) => unknown) =>
        Promise.resolve({
          data: tabla === "membresia" ? [MEMBRESIA] : tabla === "consentimiento" ? [...mockEstado.vigentes] : tabla === "enlace_compartido" ? [...mockEstado.enlaces] : [],
          error: tabla === "enlace_compartido" && mockEstado.sinRed ? { message: "Network request failed" } : null,
        }).then(ok),
    };
    return q;
  };
  const rpc = (funcion: string, args: Record<string, unknown> = {}) => {
    mockEstado.rpcs.push({ funcion, args });
    if (funcion === "estado_servicio") return Promise.resolve({ data: mockEstado.servicio, error: null });
    if (funcion === "otorgar_consentimiento") {
      if (mockEstado.errorOtorgar) return Promise.resolve({ data: null, error: { message: mockEstado.errorOtorgar } });
      mockEstado.vigentes = mockEstado.vigentes.filter((f) => f.tipo !== args.p_tipo);
      mockEstado.vigentes.push({ tipo: String(args.p_tipo), version_texto: String(args.p_version), otorgado_en: "2026-12-01T15:00:00Z" });
    }
    if (funcion === "retirar_consentimiento") mockEstado.vigentes = mockEstado.vigentes.filter((f) => f.tipo !== args.p_tipo);
    if (funcion === "mi_autorizacion_tutor") return Promise.resolve({ data: [{ ...mockEstado.tutor }], error: null });
    if (funcion === "pedir_codigo_tutor") return Promise.resolve({ data: [{ codigo: "K7QM2XPD", vence_en: new Date(Date.now() + 30 * 60_000).toISOString() }], error: null });
    if (funcion === "crear_enlace_compartido") {
      if (mockEstado.errorCrear) return Promise.resolve({ data: null, error: { code: "P0001", message: mockEstado.errorCrear } });
      return Promise.resolve({ data: { id: "e9", token: "T".repeat(43), venceEn: "2026-12-21T15:00:00Z" }, error: null });
    }
    if (funcion === "revocar_enlace_compartido")
      mockEstado.enlaces = mockEstado.enlaces.map((e) => (e.id === args.p_id ? { ...e, revocado_en: "2026-12-14T15:00:00Z" } : e));
    return Promise.resolve({ data: null, error: null });
  };
  return {
    URL_SUPABASE: "http://base.test",
    CLAVE_PUBLICA: "clave-publica",
    supabase: {
      from: (tabla: string) => consulta(tabla),
      rpc,
      auth: {
        getSession: () => Promise.resolve({ data: { session: mockEstado.sesion && { ...(mockEstado.sesion as object), access_token: "jwt-de-prueba" } } }),
        onAuthStateChange: (cb: Escucha) => {
          mockEstado.escuchas.add(cb);
          return { data: { subscription: { unsubscribe: () => mockEstado.escuchas.delete(cb) } } };
        },
        signOut: () => Promise.resolve({ error: null }),
        refreshSession: () => Promise.resolve({ error: null }),
        startAutoRefresh: () => Promise.resolve(),
        stopAutoRefresh: () => Promise.resolve(),
      },
    },
  };
});

const legalAlDia = () =>
  (["terminos", "privacidad"] as const).map((tipo) => ({ tipo, version_texto: versionVigente(tipo), otorgado_en: "2026-12-14T15:00:00Z" }));
const conPermiso = () => [
  ...legalAlDia(),
  { tipo: "compartir_profesional", version_texto: versionVigente("compartir_profesional"), otorgado_en: "2026-12-14T15:00:00Z" },
];

beforeAll(precargarApp, TIEMPO_PRECARGA_MS);

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date("2026-12-14T15:00:00Z") });
  await AsyncStorage.clear();
  mockEstado.sesion = { user: { id: "u1", email: "socio@ejemplo.test" } };
  mockEstado.escuchas.clear();
  mockEstado.servicio = "activo";
  mockEstado.vigentes = conPermiso();
  mockEstado.perfil = { fecha_nacimiento: "1996-06-10", tutor_autorizado_en: null };
  mockEstado.rpcs = [];
  mockEstado.enlaces = [];
  mockEstado.errorCrear = null;
  mockEstado.sinRed = false;
});

afterEach(() => jest.useRealTimers());

const abrir = (ruta: string) => renderRouter("./src/app", { initialUrl: ruta });

const mockPedir = jest.fn();
const compartido = jest.mocked(compartirArchivo);
const PDF = new Uint8Array([37, 80, 68, 70]);
const respuestaPdf = () => ({ ok: true, arrayBuffer: async () => PDF.buffer });
const respuestaError = (codigo: string, status: number) => ({ ok: false, status, json: async () => ({ error: { codigo } }) });

beforeAll(precargarApp, TIEMPO_PRECARGA_MS);

const fetchOriginal = global.fetch;
beforeEach(async () => {
  jest.useFakeTimers({ now: new Date("2026-12-15T15:00:00Z") });
  await AsyncStorage.clear();
  mockEstado.sesion = { user: { id: "u1", email: "socio@ejemplo.test" } };
  mockEstado.escuchas.clear();
  mockEstado.servicio = "activo";
  mockEstado.vigentes = conPermiso();
  mockEstado.perfil = { fecha_nacimiento: "1996-06-10", tutor_autorizado_en: null };
  mockEstado.enlaces = [];
  mockEstado.sinRed = false;
  compartido.mockClear();
  mockPedir.mockReset().mockResolvedValue(respuestaPdf());
  global.fetch = mockPedir as unknown as typeof fetch;
});

afterEach(() => {
  jest.useRealTimers();
  global.fetch = fetchOriginal;
});

const generar = async () => fireEvent.press(await screen.findByRole("button", { name: "Generar PDF" }));

describe("Requirement: Entrada del informe", () => {
  it("está arriba de los enlaces y lleva al formulario", async () => {
    await abrir("/compartir");
    await fireEvent.press(await screen.findByRole("button", { name: "Informe PDF" }));
    expect(await screen.findByText("Qué incluir")).toBeTruthy();
    expect(screen.getByText("Hasta 3 meses.")).toBeTruthy();
    expect(screen.getByText("Tus fotos de progreso, medidas y notas nunca se incluyen.")).toBeTruthy();
    expect(screen.getByText(/no se puede retirar como un enlace/)).toBeTruthy();
  });

  it("también con la cadena suspendida", async () => {
    mockEstado.servicio = "suspendido";
    await abrir("/compartir/informe");
    await generar();
    expect(mockPedir).toHaveBeenCalled();
  });

  it("sin el permiso para compartir vuelve a la activación", async () => {
    mockEstado.vigentes = legalAlDia();
    await abrir("/compartir/informe");
    expect(await screen.findByText(/necesitás activar este permiso/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Generar PDF" })).toBeNull();
  });
});

describe("Requirement: Generar y compartir", () => {
  it("pide lo elegido con la sesión y abre la hoja de compartir con el PDF", async () => {
    await abrir("/compartir/informe");
    await generar();
    const [url, opciones] = mockPedir.mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe("http://base.test/functions/v1/generar-informe");
    expect(opciones.headers).toMatchObject({ apikey: "clave-publica", authorization: "Bearer jwt-de-prueba" });
    expect(JSON.parse(opciones.body)).toEqual({
      gimnasioId: "norte",
      desde: "2026-11-18",
      hasta: "2026-12-15",
      secciones: ["comidas", "fotos", "peso", "entrenamientos"],
    });
    expect(compartido).toHaveBeenCalledWith({
      nombre: "informe-2026-11-18-a-2026-12-15.pdf",
      contenido: PDF,
      mimeType: "application/pdf",
      uti: "com.adobe.pdf",
      titulo: "Informe PDF",
      borrarAlTerminar: true,
    });
    expect(screen.getByRole("button", { name: "Generar PDF" })).toBeTruthy();
  });

  it("mientras arma el informe lo dice y no deja pedir otro", async () => {
    mockPedir.mockReturnValue(new Promise(() => {}));
    await abrir("/compartir/informe");
    await generar();
    expect(screen.getByText("Armando tu informe…")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Generando…" })).toBeDisabled();
  });

  it.each([
    ["SIN_DATOS", 404, "No hay comidas, peso ni entrenamientos en esas fechas. Probá con otro rango."],
    ["DEMASIADOS_PEDIDOS", 429, "Ya generaste 5 informes en la última hora. Probá de nuevo más tarde."],
    ["RANGO_INVALIDO", 400, "Elegí un rango de hasta 3 meses que no termine después de hoy."],
    ["ERROR_INTERNO", 500, "No pudimos hacerlo. Probá de nuevo en un rato."],
  ])("explica %s", async (codigo, estado, mensaje) => {
    mockPedir.mockResolvedValue(respuestaError(codigo, estado));
    await abrir("/compartir/informe");
    await generar();
    expect(await screen.findByText(mensaje)).toBeTruthy();
    expect(compartido).not.toHaveBeenCalled();
  });

  it("sin conexión lo dice", async () => {
    mockPedir.mockRejectedValue(new TypeError("Network request failed"));
    await abrir("/compartir/informe");
    await generar();
    expect(await screen.findByText("Sin conexión. Probá de nuevo cuando tengas internet.")).toBeTruthy();
  });

  it("un rango de más de 3 meses no se manda", async () => {
    await abrir("/compartir/informe");
    await fireEvent.changeText(await screen.findByLabelText("Desde"), "01082026");
    await generar();
    expect(screen.getByText("Elegí un rango de hasta 3 meses que no termine después de hoy.")).toBeTruthy();
    expect(mockPedir).not.toHaveBeenCalled();
  });

  it("sin nada elegido no se manda", async () => {
    await abrir("/compartir/informe");
    for (const nombre of ["Comidas y agua", "Peso corporal", "Entrenamientos"])
      await fireEvent.press(await screen.findByRole("checkbox", { name: nombre }));
    await generar();
    expect(screen.getByText("Elegí al menos una cosa para incluir.")).toBeTruthy();
    expect(mockPedir).not.toHaveBeenCalled();
  });
});

describe("Requirement: Menores", () => {
  it("sin autorización del tutor ofrece pedirla", async () => {
    mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: null };
    await abrir("/compartir/informe");
    expect(await screen.findByText(/necesitás la autorización de tu tutor/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pedir autorización" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Generar PDF" })).toBeNull();
  });

  it("sin fecha de nacimiento la pide primero", async () => {
    mockEstado.perfil = { fecha_nacimiento: null, tutor_autorizado_en: null };
    await abrir("/compartir/informe");
    expect(await screen.findByText("¿Cuándo naciste?")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Generar PDF" })).toBeNull();
  });
});
