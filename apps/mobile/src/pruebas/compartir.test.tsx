import AsyncStorage from "@react-native-async-storage/async-storage";
import { versionVigente } from "@app/shared";
import { fireEvent, screen } from "@testing-library/react-native";
import * as Clipboard from "expo-clipboard";
import { renderRouter } from "expo-router/testing-library";
import { Share } from "react-native";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// C-31 (spec enlaces-compartidos): crear, ver y revocar enlaces desde la app, con el router real.
// La base se simula: sus reglas se prueban con pgTAP (630) y la página pública en apps/web y e2e.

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
const enlace = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  desde: "2026-11-16",
  hasta: "2026-12-14",
  secciones: ["comidas", "entrenamientos", "fotos"],
  vence_en: "2026-12-21T15:00:00Z",
  revocado_en: null,
  accesos: 0,
  ultimo_acceso_en: null,
  ...extra,
});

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
const rpc = (funcion: string) => mockEstado.rpcs.filter((r) => r.funcion === funcion);

describe("Requirement: Entrada en el perfil", () => {
  it("cuenta los enlaces vigentes y lleva a la lista", async () => {
    mockEstado.enlaces = [enlace("e1"), enlace("e2", { revocado_en: "2026-12-02T10:00:00Z" })];
    await abrir("/");
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    expect(await screen.findByText("1 enlace vigente")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Compartir con un profesional" }));
    expect(await screen.findByText("Tus enlaces")).toBeTruthy();
  });
});

describe("Requirement: Consentimiento para compartir", () => {
  it("sin el permiso no ofrece crear; activarlo lo otorga y muestra la lista vacía", async () => {
    mockEstado.vigentes = legalAlDia();
    await abrir("/compartir");
    expect(await screen.findByText(/necesitás activar este permiso/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Crear enlace" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Activar permiso" }));
    expect(await screen.findByText("Todavía no creaste ninguno.")).toBeTruthy();
    expect(rpc("otorgar_consentimiento")[0]?.args.p_tipo).toBe("compartir_profesional");
  });
});

describe("Requirement: Lista y revocación", () => {
  it("muestra estado, contenido y aperturas de cada enlace", async () => {
    mockEstado.enlaces = [
      enlace("e1", { accesos: 3, ultimo_acceso_en: "2026-12-14T13:12:00Z" }),
      enlace("e2", { secciones: ["comidas"], vence_en: "2026-11-30T15:00:00Z", accesos: 1 }),
      enlace("e3", { secciones: ["peso"], revocado_en: "2026-11-02T15:00:00Z" }),
    ];
    await abrir("/compartir");
    expect(await screen.findByText("Vigente")).toBeTruthy();
    expect(screen.getByText("Vencido")).toBeTruthy();
    expect(screen.getByText("Revocado")).toBeTruthy();
    expect(screen.getByText("Comidas, fotos, entrenamientos")).toBeTruthy();
    expect(screen.getByText(/Vence el 21\/12 · 3 aperturas, la última hoy/)).toBeTruthy();
    expect(screen.getByText("Venció el 30/11 · 1 apertura")).toBeTruthy();
    expect(screen.getByText("Lo cortaste el 2/11")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Revocar" })).toHaveLength(1);
  });

  it("revocar pide confirmación y recién ahí corta", async () => {
    mockEstado.enlaces = [enlace("e1")];
    await abrir("/compartir");
    await fireEvent.press(await screen.findByRole("button", { name: "Revocar" }));
    expect(screen.getByText("¿Revocar este enlace?")).toBeTruthy();
    expect(rpc("revocar_enlace_compartido")).toHaveLength(0);
    await fireEvent.press(screen.getByRole("button", { name: "Revocar enlace" }));
    expect(await screen.findByText("Revocado")).toBeTruthy();
    expect(rpc("revocar_enlace_compartido")[0]?.args).toEqual({ p_id: "e1" });
  });

  it("con 5 vigentes avisa y no deja crear otro", async () => {
    mockEstado.enlaces = ["a", "b", "c", "d", "e"].map((id) => enlace(id));
    await abrir("/compartir");
    expect(await screen.findByText("Ya tenés 5 enlaces vigentes. Revocá uno para crear otro.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Crear enlace" })).toBeDisabled();
  });

  it("sin conexión lo dice y no muestra la lista como vacía", async () => {
    mockEstado.sinRed = true;
    await abrir("/compartir");
    expect(await screen.findByText("Sin conexión. Probá de nuevo cuando tengas internet.")).toBeTruthy();
    expect(screen.queryByText("Todavía no creaste ninguno.")).toBeNull();
  });
});

describe("Requirement: Crear un enlace", () => {
  it("manda lo elegido y muestra la dirección una sola vez, con copiar y compartir", async () => {
    const copiar = jest.spyOn(Clipboard, "setStringAsync").mockResolvedValue(true);
    const compartir = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    await abrir("/compartir/nuevo");
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Peso corporal" }));
    await fireEvent.press(screen.getByRole("radio", { name: "15 días" }));
    await fireEvent.press(screen.getByRole("button", { name: "Crear enlace" }));

    const url = "http://localhost:3000/compartido/" + "T".repeat(43);
    expect(await screen.findByText(url)).toBeTruthy();
    expect(screen.getByText("Listo. Vence el lun 21/12.")).toBeTruthy();
    expect(screen.getByText(/no lo vas a poder ver de nuevo/)).toBeTruthy();
    expect(rpc("crear_enlace_compartido")[0]?.args).toEqual({
      p_gimnasio: "norte",
      p_desde: "2026-11-16",
      p_hasta: "2026-12-14",
      p_secciones: ["comidas", "fotos", "peso", "entrenamientos"],
      p_dias: 15,
    });
    await fireEvent.press(screen.getByRole("button", { name: "Copiar enlace" }));
    expect(copiar).toHaveBeenCalledWith(url);
    await fireEvent.press(screen.getByRole("button", { name: "Compartir" }));
    expect(compartir).toHaveBeenCalledWith({ message: url });
  });

  it("sin comidas, las fotos se apagan y no se pueden elegir", async () => {
    await abrir("/compartir/nuevo");
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Comidas y agua" }));
    expect(screen.getByRole("checkbox", { name: "Fotos de los platos" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Crear enlace" }));
    expect(rpc("crear_enlace_compartido")[0]?.args.p_secciones).toEqual(["entrenamientos"]);
  });

  it("un rango al revés no se manda", async () => {
    await abrir("/compartir/nuevo");
    await fireEvent.changeText(await screen.findByLabelText("Desde"), "20122026");
    await fireEvent.press(screen.getByRole("button", { name: "Crear enlace" }));
    expect(screen.getByText(/Revisá las fechas/)).toBeTruthy();
    expect(rpc("crear_enlace_compartido")).toHaveLength(0);
  });

  it("un rechazo de la base se explica", async () => {
    mockEstado.errorCrear = "DEMASIADOS_ENLACES";
    await abrir("/compartir/nuevo");
    await fireEvent.press(await screen.findByRole("button", { name: "Crear enlace" }));
    expect(await screen.findByText("Ya tenés 5 enlaces vigentes. Revocá uno para crear otro.")).toBeTruthy();
  });
});

describe("Requirement: Menores", () => {
  it("sin autorización del tutor ofrece pedirla en vez del formulario", async () => {
    mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: null };
    await abrir("/compartir/nuevo");
    expect(await screen.findByText(/necesitás la autorización de tu tutor/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pedir autorización" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Crear enlace" })).toBeNull();
  });

  it("sin fecha de nacimiento la pide primero", async () => {
    mockEstado.perfil = { fecha_nacimiento: null, tutor_autorizado_en: null };
    await abrir("/compartir/nuevo");
    expect(await screen.findByText("¿Cuándo naciste?")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Crear enlace" })).toBeNull();
  });
});
