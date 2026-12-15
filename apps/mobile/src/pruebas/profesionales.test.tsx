import AsyncStorage from "@react-native-async-storage/async-storage";
import { versionVigente } from "@app/shared";
import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { precargarApp, TIEMPO_PRECARGA_MS } from "./precargar-app";

// C-33 (spec acceso-profesional-en-la-app): invitar, ver y cortar profesionales desde la app, con el router real.
// La base se simula: sus reglas se prueban con pgTAP (660) y el servicio de invitaciones en apps/web.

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
  profesionales: { invitaciones: Record<string, unknown>[]; accesos: Record<string, unknown>[] };
  sinRed: boolean;
  tutor: { estado: string; email_enmascarado: string | null; vence_en: string | null; envios_restantes: number };
} = { sesion: null, escuchas: new Set(), servicio: "activo", vigentes: [], perfil: { fecha_nacimiento: null, tutor_autorizado_en: null }, actualizaciones: [], rpcs: [], errorOtorgar: null, profesionales: { invitaciones: [], accesos: [] }, sinRed: false, tutor: { estado: "sin_pedido", email_enmascarado: null, vence_en: null, envios_restantes: 3 } };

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
    if (funcion === "mis_profesionales") {
      if (mockEstado.sinRed) return Promise.resolve({ data: null, error: { message: "Network request failed" } });
      return Promise.resolve({ data: structuredClone(mockEstado.profesionales), error: null });
    }
    if (funcion === "revocar_acceso_profesional")
      mockEstado.profesionales.accesos = mockEstado.profesionales.accesos.map((a) => (a.id === args.p_id ? { ...a, estado: "revocado", revocadoEn: "2026-12-14T15:00:00Z" } : a));
    if (funcion === "cancelar_invitacion_profesional")
      mockEstado.profesionales.invitaciones = mockEstado.profesionales.invitaciones.filter((i) => i.id !== args.p_id);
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
  { tipo: "registro_nutricional", version_texto: versionVigente("registro_nutricional"), otorgado_en: "2026-12-14T15:00:00Z" },
];
/** Los ids de la base son GUID: los de prueba (a1, i1…) se convierten en uno válido y estable. */
const u = (x: string) => `c0000000-0000-4000-8000-${[...x].map((c) => c.charCodeAt(0).toString(16)).join("").padEnd(12, "0").slice(0, 12)}`;
const acceso = (id: string, extra: Record<string, unknown> = {}) => ({
  id: u(id),
  email: "nutri@ejemplo.test",
  secciones: ["comidas", "peso"],
  historialDesde: "2026-10-01",
  puedeEditarMetas: false,
  deficitHabilitado: false,
  venceEn: "2027-03-13T15:00:00Z",
  revocadoEn: null,
  aperturas: 0,
  ultimoAccesoEn: null,
  creadoEn: "2026-12-10T15:00:00Z",
  estado: "vigente",
  ...extra,
});
const invitacion = (id: string, extra: Record<string, unknown> = {}) => ({
  id: u(id),
  email: "otra@ejemplo.test",
  secciones: ["comidas"],
  historialDesde: "2026-10-01",
  puedeEditarMetas: false,
  dias: 90,
  venceEn: "2026-12-21T15:00:00Z",
  enviadaEn: "2026-12-14T14:00:00Z",
  vencida: false,
  ...extra,
});

const fetchMock = jest.fn();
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
  mockEstado.profesionales = { invitaciones: [], accesos: [] };
  mockEstado.sinRed = false;
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: "i9", email: "nutri@ejemplo.test", venceEn: "2026-12-21T15:00:00Z", enviada: true }) });
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => jest.useRealTimers());

const abrir = (ruta: string) => renderRouter("./src/app", { initialUrl: ruta });
const rpc = (funcion: string) => mockEstado.rpcs.filter((r) => r.funcion === funcion);

describe("Requirement: Lista de profesionales", () => {
  it("muestra invitaciones pendientes y accesos con su estado y aperturas", async () => {
    mockEstado.profesionales = {
      invitaciones: [invitacion("i1"), invitacion("i2", { email: "sin@ejemplo.test", enviadaEn: null })],
      accesos: [acceso("a1", { aperturas: 3 }), acceso("a2", { email: "vieja@ejemplo.test", estado: "vencido" })],
    };
    await abrir("/profesionales");
    expect(await screen.findByText("otra@ejemplo.test")).toBeTruthy();
    expect(screen.getByText("Pendiente · vence el 21/12")).toBeTruthy();
    expect(screen.getByText("Sin enviar · vence el 21/12")).toBeTruthy();
    expect(screen.getAllByText("Con acceso").length).toBeGreaterThan(1);
    expect(screen.getByText("Terminó")).toBeTruthy();
    expect(screen.getByText(/hasta el 13\/3 · solo mirar · 3 aperturas/)).toBeTruthy();
  });

  it("sin nadie invitado lo dice", async () => {
    await abrir("/profesionales");
    expect(await screen.findByText("Todavía no invitaste a nadie.")).toBeTruthy();
  });

  it("con 3 entre accesos vigentes e invitaciones avisa y no deja invitar", async () => {
    mockEstado.profesionales = { invitaciones: [invitacion("i1")], accesos: [acceso("a1"), acceso("a2", { email: "b@ejemplo.test" })] };
    await abrir("/profesionales");
    expect(await screen.findByText(/Llegaste al máximo de 3 profesionales/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Invitar a un profesional" })).toBeDisabled();
  });

  it("sin el permiso para compartir manda a activarlo", async () => {
    mockEstado.vigentes = legalAlDia();
    await abrir("/profesionales");
    expect(await screen.findByText(/activar el permiso para compartir con profesionales/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Activar permiso" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Invitar a un profesional" })).toBeNull();
  });

  it("sin conexión lo dice y no muestra la lista como vacía", async () => {
    mockEstado.sinRed = true;
    await abrir("/profesionales");
    expect(await screen.findByText("No pudimos conectarnos. Revisá tu conexión e intentá de nuevo.")).toBeTruthy();
    expect(screen.queryByText("Todavía no invitaste a nadie.")).toBeNull();
  });

  it("cancelar una invitación pide confirmación y recién ahí la borra", async () => {
    mockEstado.profesionales = { invitaciones: [invitacion("i1")], accesos: [] };
    await abrir("/profesionales");
    const botones = await screen.findAllByRole("button", { name: "Cancelar invitación" });
    await fireEvent.press(botones[0]!);
    expect(rpc("cancelar_invitacion_profesional")).toHaveLength(0);
    await fireEvent.press(screen.getAllByRole("button", { name: "Cancelar invitación" }).at(-1)!);
    expect(await screen.findByText("Todavía no invitaste a nadie.")).toBeTruthy();
    expect(rpc("cancelar_invitacion_profesional")[0]?.args).toEqual({ p_id: u("i1") });
  });

  it("reenviar le pide al sitio un enlace nuevo", async () => {
    mockEstado.profesionales = { invitaciones: [invitacion("i1", { enviadaEn: null })], accesos: [] };
    await abrir("/profesionales");
    await fireEvent.press(await screen.findByRole("button", { name: "Reenviar" }));
    expect(await screen.findByText(/Le mandamos un mail a nutri@ejemplo.test/)).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ accion: "reenviar", invitacionId: u("i1") });
  });
});

describe("Requirement: Invitar", () => {
  it("revisa lo elegido y recién al confirmar manda el pedido al sitio", async () => {
    await abrir("/profesionales/nuevo");
    await fireEvent.changeText(await screen.findByLabelText("Email del profesional"), "  Nutri@Ejemplo.test ");
    await fireEvent.press(screen.getByRole("checkbox", { name: "Puede editar mis metas" }));
    await fireEvent.press(screen.getByRole("button", { name: "Revisar" }));

    expect(await screen.findByText("¿Invitar a nutri@ejemplo.test?")).toBeTruthy();
    expect(screen.getByText(/comidas y agua, fotos de platos y peso corporal, desde el 16\/11\/2026/)).toBeTruthy();
    expect(screen.getByText(/editar tus metas/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Enviar invitación" }));
    expect(await screen.findByText("Invitación enviada")).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:3000/api/profesional/invitar");
    expect(init.headers.authorization).toBe("Bearer jwt-de-prueba");
    expect(JSON.parse(init.body)).toEqual({
      accion: "invitar",
      gimnasioId: "norte",
      email: "nutri@ejemplo.test",
      secciones: ["comidas", "fotos", "peso"],
      historialDesde: "2026-11-16",
      puedeEditarMetas: true,
      dias: 90,
    });
  });

  it("si el mail no salió lo dice y manda a reenviar", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ id: "i9", email: "nutri@ejemplo.test", enviada: false }) });
    await abrir("/profesionales/nuevo");
    await fireEvent.changeText(await screen.findByLabelText("Email del profesional"), "nutri@ejemplo.test");
    await fireEvent.press(screen.getByRole("button", { name: "Revisar" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Enviar invitación" }));
    expect(await screen.findByText("No pudimos enviar el mail")).toBeTruthy();
  });

  it("un rechazo de la base vuelve al formulario y se explica", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: "DEMASIADOS_PROFESIONALES" }) });
    await abrir("/profesionales/nuevo");
    await fireEvent.changeText(await screen.findByLabelText("Email del profesional"), "nutri@ejemplo.test");
    await fireEvent.press(screen.getByRole("button", { name: "Revisar" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Enviar invitación" }));
    expect(await screen.findByText(/Llegaste al máximo de 3 profesionales/)).toBeTruthy();
    expect(screen.getByLabelText("Email del profesional")).toBeTruthy();
  });

  it("un email inválido no se manda", async () => {
    await abrir("/profesionales/nuevo");
    await fireEvent.changeText(await screen.findByLabelText("Email del profesional"), "nutri");
    await fireEvent.press(screen.getByRole("button", { name: "Revisar" }));
    expect(screen.getByText("Revisá el email.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("las fotos de platos necesitan las comidas", async () => {
    await abrir("/profesionales/nuevo");
    await fireEvent.press(await screen.findByRole("checkbox", { name: "Comidas y agua" }));
    expect(screen.getByRole("checkbox", { name: "Fotos de platos" })).toBeDisabled();
  });

  it("medidas y fotos de progreso se ofrecen solo con su permiso", async () => {
    await abrir("/profesionales/nuevo");
    expect(await screen.findByRole("checkbox", { name: "Medidas corporales" })).toBeDisabled();
    expect(screen.getByText(/activá «Medidas corporales y fotos de progreso» en Privacidad/)).toBeTruthy();
  });

  it("un menor con autorización no ve las fotos de progreso y se le avisa", async () => {
    mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: "2026-12-01T10:00:00Z" };
    await abrir("/profesionales/nuevo");
    expect(await screen.findByText(/Sos menor de 18/)).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Fotos de progreso" })).toBeNull();
  });

  it("un menor sin autorización del tutor ofrece pedirla en vez del formulario", async () => {
    mockEstado.perfil = { fecha_nacimiento: "2011-06-10", tutor_autorizado_en: null };
    await abrir("/profesionales/nuevo");
    expect(await screen.findByText(/Necesitás la autorización de tu madre, padre o tutor/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Revisar" })).toBeNull();
  });
});

describe("Requirement: Detalle, renovar y cortar", () => {
  it("renovar manda los días elegidos", async () => {
    mockEstado.profesionales = { invitaciones: [], accesos: [acceso("a1")] };
    await abrir("/profesionales");
    await fireEvent.press(await screen.findByRole("button", { name: "nutri@ejemplo.test" }));
    await fireEvent.press(await screen.findByRole("radio", { name: "30 días" }));
    await fireEvent.press(screen.getAllByRole("button", { name: "Renovar" }).at(-1)!);
    expect(rpc("renovar_acceso_profesional")[0]?.args).toEqual({ p_id: u("a1"), p_dias: 30 });
  });

  it("cortar pide confirmación y recién ahí corta; la lista lo muestra como cortado", async () => {
    mockEstado.profesionales = { invitaciones: [], accesos: [acceso("a1")] };
    await abrir("/profesionales");
    await fireEvent.press(await screen.findByRole("button", { name: "nutri@ejemplo.test" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Cortar acceso" }));
    expect(screen.getByText("¿Cortar el acceso de nutri@ejemplo.test?")).toBeTruthy();
    expect(rpc("revocar_acceso_profesional")).toHaveLength(0);
    await fireEvent.press(screen.getAllByRole("button", { name: "Cortar acceso" }).at(-1)!);
    expect(await screen.findByText("Cortado")).toBeTruthy();
    expect(rpc("revocar_acceso_profesional")[0]?.args).toEqual({ p_id: u("a1") });
  });

  it("con el servicio suspendido no se renueva ni se edita, pero cortar sigue disponible", async () => {
    mockEstado.servicio = "suspendido";
    mockEstado.profesionales = { invitaciones: [], accesos: [acceso("a1")] };
    await abrir("/profesionales");
    await fireEvent.press(await screen.findByRole("button", { name: "nutri@ejemplo.test" }));
    expect((await screen.findAllByRole("button", { name: "Renovar" })).at(-1)).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cortar acceso" })).toBeEnabled();
  });
});
