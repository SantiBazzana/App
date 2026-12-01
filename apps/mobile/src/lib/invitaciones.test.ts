import AsyncStorage from "@react-native-async-storage/async-storage";
import { codigoDesdeQr, mensajeDeCanje, normalizarCodigo } from "./codigo-invitacion";

const mockRpc = jest.fn();
const mockRefresh = jest.fn(async () => ({ data: {}, error: null }));
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (...a: unknown[]) => mockRpc(...a), auth: { refreshSession: () => mockRefresh() } },
}));

let inv: typeof import("./invitaciones");
beforeAll(() => {
  inv = jest.requireActual<typeof import("./invitaciones")>("./invitaciones");
});
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe("código de invitación", () => {
  it("normaliza mayúsculas, espacios y guiones", () => {
    expect(normalizarCodigo(" cntr-a226 ")).toBe("CNTRA226");
  });

  it("rechaza códigos con caracteres que no existen en las invitaciones", () => {
    expect(normalizarCodigo("CNTRA2I6")).toBeNull(); // I
    expect(normalizarCodigo("CNTRA20")).toBeNull(); // corto y con 0
  });

  it("QR con enlace: toma el código del final de /invitacion/<código>", () => {
    expect(codigoDesdeQr("https://panel.ejemplo.test/invitacion/CNTRA226")).toBe("CNTRA226");
    expect(codigoDesdeQr("https://panel.ejemplo.test/invitacion/cntra226?x=1")).toBe("CNTRA226");
  });

  it("QR con el código solo", () => {
    expect(codigoDesdeQr("CNTRA226")).toBe("CNTRA226");
  });

  it("QR de otra cosa: null", () => {
    expect(codigoDesdeQr("https://otro-sitio.test/promo")).toBeNull();
    expect(codigoDesdeQr("hola")).toBeNull();
  });
});

describe("mensajeDeCanje", () => {
  it.each([
    ["INVITACION_INEXISTENTE", "No encontramos ese código. Revisalo e intentá de nuevo."],
    ["INVITACION_VENCIDA", "Este código venció. Pedile uno nuevo a tu gimnasio."],
    ["INVITACION_AGOTADA", "Este código ya no tiene lugares disponibles. Pedile uno nuevo a tu gimnasio."],
    ["CADENA_SUSPENDIDA", "Tu gimnasio no está recibiendo socios nuevos en este momento."],
    ["DEMASIADOS_INTENTOS", "Demasiados intentos. Esperá unos minutos y probá de nuevo."],
  ] as const)("%s", (codigo, texto) => {
    expect(mensajeDeCanje(codigo)).toBe(texto);
  });
});

describe("Requirement: Canje de un código válido", () => {
  it("canjea en la cadena de la app y renueva la sesión", async () => {
    mockRpc.mockResolvedValue({ data: [{ resultado: "OK", gimnasio_id: "norte", rol: "socio" }], error: null });
    expect(await inv.canjearCodigo(" cntra-226 ")).toEqual({ ok: true, yaEraMiembro: false });
    expect(mockRpc).toHaveBeenCalledWith("canjear_invitacion", { p_codigo: "CNTRA226", p_slug: "cadena-norte" });
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("ya era miembro: ok sin cambios", async () => {
    mockRpc.mockResolvedValue({ data: [{ resultado: "YA_ERA_MIEMBRO", gimnasio_id: "norte", rol: "socio" }], error: null });
    expect(await inv.canjearCodigo("CNTRA226")).toEqual({ ok: true, yaEraMiembro: true });
  });

  it("código rechazado: devuelve el motivo", async () => {
    mockRpc.mockResolvedValue({ data: [{ resultado: "INVITACION_VENCIDA", gimnasio_id: null, rol: null }], error: null });
    expect(await inv.canjearCodigo("VENCDA26")).toEqual({ ok: false, error: "INVITACION_VENCIDA" });
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("código mal escrito: no llega a la base", async () => {
    expect(await inv.canjearCodigo("ABC")).toEqual({ ok: false, error: "INVITACION_INEXISTENTE" });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("demasiados intentos (excepción de la base)", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "DEMASIADOS_INTENTOS" } });
    expect(await inv.canjearCodigo("CNTRA226")).toEqual({ ok: false, error: "DEMASIADOS_INTENTOS" });
  });
});

describe("Requirement: Código antes de tener cuenta", () => {
  it("se guarda y se canjea al iniciar sesión, una sola vez", async () => {
    await inv.guardarCodigoPendiente("cntra226");
    mockRpc.mockResolvedValue({ data: [{ resultado: "OK", gimnasio_id: "norte", rol: "socio" }], error: null });
    expect(await inv.canjearPendiente()).toEqual({ ok: true, yaEraMiembro: false });
    expect(await inv.canjearPendiente()).toBeNull();
  });
});

describe("Requirement: Canje automático por email", () => {
  it("devuelve cuántas canjeó y renueva la sesión si hubo alguna", async () => {
    mockRpc.mockResolvedValue({ data: 1, error: null });
    expect(await inv.canjearPorEmail()).toBe(1);
    expect(mockRpc).toHaveBeenCalledWith("canjear_invitaciones_por_email", { p_slug: "cadena-norte" });
    expect(mockRefresh).toHaveBeenCalled();
  });
});

describe("Requirement: Código de mostrador temporal (quién y para qué sedes)", () => {
  it("solo el Jefe y los admins de sede pueden invitar", () => {
    expect(inv.puedeInvitar(["jefe_admin"])).toBe(true);
    expect(inv.puedeInvitar(["socio", "admin_sede"])).toBe(true);
    expect(inv.puedeInvitar(["entrenador"])).toBe(false);
    expect(inv.puedeInvitar(["socio"])).toBe(false);
  });

  it("entrenador o socio: ninguna sede, sin consultar", async () => {
    expect(await inv.sedesParaInvitar("norte", "u1", ["entrenador", "socio"])).toEqual([]);
  });
});

describe("Requirement: Código de mostrador temporal", () => {
  it("abre, renueva y cierra", async () => {
    mockRpc.mockResolvedValueOnce({ data: [{ id: "i1", codigo: "MSTRDR26", vence_en: "2026-12-01T20:00:00Z" }], error: null });
    expect(await inv.abrirCodigoMostrador("sede-centro")).toEqual({ id: "i1", codigo: "MSTRDR26" });
    mockRpc.mockResolvedValueOnce({ data: "2026-12-01T20:15:00Z", error: null });
    await inv.renovarCodigoMostrador("i1");
    mockRpc.mockResolvedValueOnce({ data: null, error: null });
    await inv.cerrarCodigoMostrador("i1");
    expect(mockRpc.mock.calls.map((c) => c[0])).toEqual(["abrir_codigo_mostrador", "renovar_codigo_mostrador", "cerrar_codigo_mostrador"]);
  });
});
