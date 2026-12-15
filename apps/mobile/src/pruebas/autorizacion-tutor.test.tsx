import AsyncStorage from "@react-native-async-storage/async-storage";
import { versionVigente } from "@app/shared";
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// C-52 (spec autorizacion-del-tutor): pedir la autorización y cargar la fecha de nacimiento, con el router
// real. La base y la ruta del sitio se simulan: sus reglas se prueban con pgTAP (620) y en apps/web.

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
  tutor: { estado: string; email_enmascarado: string | null; vence_en: string | null; envios_restantes: number };
} = { sesion: null, escuchas: new Set(), servicio: "activo", vigentes: [], perfil: { fecha_nacimiento: null, tutor_autorizado_en: null }, actualizaciones: [], rpcs: [], errorOtorgar: null, tutor: { estado: "sin_pedido", email_enmascarado: null, vence_en: null, envios_restantes: 3 } };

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
          data: tabla === "membresia" ? [MEMBRESIA] : tabla === "consentimiento" ? [...mockEstado.vigentes] : [],
          error: null,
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

const pedidos: { url: string; init: RequestInit }[] = [];
let respuestaDelSitio: { estado: number; cuerpo: Record<string, string> };

const legalAlDia = () =>
  (["terminos", "privacidad"] as const).map((tipo) => ({ tipo, version_texto: versionVigente(tipo), otorgado_en: "2026-12-14T15:00:00Z" }));

beforeAll(precargarApp, TIEMPO_PRECARGA_MS);

beforeEach(async () => {
  await AsyncStorage.clear();
  mockEstado.sesion = { user: { id: "u1", email: "socio.menor@ejemplo.test" } };
  mockEstado.escuchas.clear();
  mockEstado.servicio = "activo";
  mockEstado.vigentes = legalAlDia();
  mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: null };
  mockEstado.actualizaciones = [];
  mockEstado.rpcs = [];
  mockEstado.tutor = { estado: "sin_pedido", email_enmascarado: null, vence_en: null, envios_restantes: 3 };
  pedidos.length = 0;
  respuestaDelSitio = { estado: 200, cuerpo: { venceEn: "2026-12-17T17:30:00Z" } };
  global.fetch = jest.fn((url: string, init: RequestInit) => {
    pedidos.push({ url, init });
    if (respuestaDelSitio.estado === 200) mockEstado.tutor = { estado: "pendiente", email_enmascarado: "tu•••@ejemplo.test", vence_en: respuestaDelSitio.cuerpo.venceEn ?? null, envios_restantes: 2 };
    return Promise.resolve({ ok: respuestaDelSitio.estado === 200, status: respuestaDelSitio.estado, json: () => Promise.resolve(respuestaDelSitio.cuerpo) });
  }) as unknown as typeof fetch;
});

const irANutricion = async () => {
  await renderRouter("./src/app", { initialUrl: "/" });
  await fireEvent.press(await screen.findByRole("tab", { name: "Nutrición" }));
};

describe("Requirement: Pedido por email", () => {
  it("Pedido enviado: manda el email al sitio con la sesión y muestra que está pendiente", async () => {
    await irANutricion();
    await fireEvent.press(await screen.findByRole("button", { name: "Pedir por email" }));
    await fireEvent.changeText(await screen.findByLabelText("Email de tu madre, padre o tutor"), " Tutora@ejemplo.test ");
    await fireEvent.press(screen.getByRole("button", { name: "Enviar pedido" }));

    expect(await screen.findByText("Pendiente de respuesta")).toBeTruthy();
    expect(screen.getByText("tu•••@ejemplo.test")).toBeTruthy();
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]?.url).toBe("http://localhost:3000/api/tutor/pedido");
    expect(pedidos[0]?.init.headers).toMatchObject({ authorization: "Bearer jwt-de-prueba" });
    expect(JSON.parse(String(pedidos[0]?.init.body))).toEqual({ gimnasioId: "norte", email: "tutora@ejemplo.test" });
  });

  it("Su propio email: muestra por qué no salió", async () => {
    respuestaDelSitio = { estado: 400, cuerpo: { error: "EMAIL_PROPIO" } };
    await irANutricion();
    await fireEvent.press(await screen.findByRole("button", { name: "Pedir por email" }));
    await fireEvent.changeText(await screen.findByLabelText("Email de tu madre, padre o tutor"), "socio.menor+mama@ejemplo.test");
    await fireEvent.press(screen.getByRole("button", { name: "Enviar pedido" }));
    expect(await screen.findByText(/Ese es tu propio email/)).toBeTruthy();
    expect(screen.queryByText("Pendiente de respuesta")).toBeNull();
  });

  it("Un email mal escrito no se manda", async () => {
    await irANutricion();
    await fireEvent.press(await screen.findByRole("button", { name: "Pedir por email" }));
    await fireEvent.changeText(await screen.findByLabelText("Email de tu madre, padre o tutor"), "laura");
    await fireEvent.press(screen.getByRole("button", { name: "Enviar pedido" }));
    expect(await screen.findByText("Revisá el email.")).toBeTruthy();
    expect(pedidos).toHaveLength(0);
  });
});

describe("Requirement: Autorización en la recepción", () => {
  it("muestra el código en dos grupos, con su QR y su vencimiento", async () => {
    await irANutricion();
    await fireEvent.press(await screen.findByRole("button", { name: "Firmar en el gimnasio" }));
    expect(await screen.findByText("K7QM-2XPD")).toBeTruthy();
    expect(screen.getByTestId("qr-tutor")).toBeTruthy();
    expect(screen.getByText(/Vence en (29|30) minutos/)).toBeTruthy();
    expect(mockEstado.rpcs).toContainEqual({ funcion: "pedir_codigo_tutor", args: { p_gimnasio: "norte" } });
  });
});

describe("Requirement: Qué habilita la autorización", () => {
  it("Autorizado: avisa y falta que el socio active", async () => {
    mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: "2026-12-14T10:00:00Z" };
    await irANutricion();
    expect(await screen.findByText("Tu tutor autorizó el registro de comidas.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Activar" })).toBeTruthy();
    expect(screen.getByText(/bajar grasa» no está disponible/)).toBeTruthy();
  });
});

describe("Requirement: Fecha de nacimiento para el registro nutricional", () => {
  beforeEach(() => {
    mockEstado.perfil = { fecha_nacimiento: null, tutor_autorizado_en: null };
  });

  it("Sin fecha: la pide antes de activar y la guarda", async () => {
    await irANutricion();
    expect(await screen.findByText("¿Cuándo naciste?")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Activar" })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("Fecha de nacimiento"), "15011996");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar fecha" }));
    expect(mockEstado.actualizaciones).toContainEqual({ tabla: "perfil_cadena", valores: { fecha_nacimiento: "1996-01-15" } });
  });

  it("Fecha imposible: no se guarda", async () => {
    await irANutricion();
    await fireEvent.changeText(await screen.findByLabelText("Fecha de nacimiento"), "31022010");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar fecha" }));
    expect(await screen.findByText("Revisá la fecha de nacimiento.")).toBeTruthy();
    expect(mockEstado.actualizaciones).toHaveLength(0);
  });

  it("Privacidad: el registro nutricional espera la fecha", async () => {
    await renderRouter("./src/app", { initialUrl: "/" });
    await fireEvent.press(await screen.findByRole("tab", { name: "Perfil" }));
    await fireEvent.press(await screen.findByTestId("ir-privacidad"));
    expect((await screen.findByTestId("privacidad-registro_nutricional")).props.disabled).toBe(true);
    // C-34: las medidas corporales siguen la misma regla, así que la fila de medidas dice lo mismo.
    expect(screen.getAllByText("Cargá tu fecha de nacimiento en Nutrición")).toHaveLength(2);
    expect((await screen.findByTestId("privacidad-medidas_corporales")).props.disabled).toBe(true);
  });
});
