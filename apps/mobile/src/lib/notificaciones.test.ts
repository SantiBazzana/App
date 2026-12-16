import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import {
  cancelarRecordatorios,
  guardarRecordatorios,
  leerRecordatorios,
  quitarEsteTelefono,
  registrarEsteTelefono,
  reprogramarRecordatorios,
  textoDeNotificacion,
  cuandoLlego,
} from "./notificaciones";

const mockRpc = jest.fn();
jest.mock("@/lib/supabase", () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

const NORTE = "b0000000-0000-4000-8000-000000000001";
const mock = Notifications as unknown as Record<string, jest.Mock>;

beforeEach(async () => {
  jest.clearAllMocks();
  mockRpc.mockResolvedValue({ data: null, error: null });
  mock.getPermissionsAsync!.mockResolvedValue({ granted: true, canAskAgain: true });
  mock.getAllScheduledNotificationsAsync!.mockResolvedValue([]);
  await AsyncStorage.clear();
});

describe("registro del teléfono", () => {
  it("con permiso, registra el token de Expo en la cadena", async () => {
    expect(await registrarEsteTelefono(NORTE)).toBe("registrado");
    expect(mockRpc).toHaveBeenCalledWith("registrar_dispositivo", expect.objectContaining({ p_gimnasio: NORTE, p_token: "ExponentPushToken[prueba]" }));
  });
  it("sin permiso no pide nada al servidor", async () => {
    mock.getPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: true });
    expect(await registrarEsteTelefono(NORTE)).toBe("sin_permiso");
    expect(mockRpc).not.toHaveBeenCalled();
  });
  it("si el servidor falla, avisa el error sin romper", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "x" } });
    expect(await registrarEsteTelefono(NORTE)).toBe("error");
  });
  it("al cerrar sesión da de baja el token guardado", async () => {
    await registrarEsteTelefono(NORTE);
    mockRpc.mockClear();
    await quitarEsteTelefono();
    expect(mockRpc).toHaveBeenCalledWith("quitar_dispositivo", { p_token: "ExponentPushToken[prueba]" });
    mockRpc.mockClear();
    await quitarEsteTelefono();
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

describe("recordatorios en el teléfono", () => {
  const activos = {
    entrenar: { activo: true, dias: [1, 2, 3, 4, 5, 6, 7], hora: "18:00" },
    comidas: { activo: true, horarios: ["09:00", "21:00"] },
  };
  it("sin nada guardado están apagados", async () => {
    const r = await leerRecordatorios("u1", NORTE);
    expect(r.entrenar.activo).toBe(false);
    expect(r.comidas.activo).toBe(false);
  });
  it("guarda y vuelve a leer", async () => {
    await guardarRecordatorios("u1", NORTE, activos);
    expect(await leerRecordatorios("u1", NORTE)).toEqual(activos);
  });
  it("programa avisos de una sola vez y no pasa del tope", async () => {
    await guardarRecordatorios("u1", NORTE, activos);
    const cantidad = await reprogramarRecordatorios("u1", NORTE, { entrenoHoy: false });
    expect(cantidad).toBeGreaterThan(0);
    expect(cantidad).toBeLessThanOrEqual(60);
    expect(mock.scheduleNotificationAsync).toHaveBeenCalledTimes(cantidad);
    const llamada = mock.scheduleNotificationAsync!.mock.calls[0]![0] as { identifier: string; content: { title: string }; trigger: { type: string } };
    expect(llamada.identifier).toMatch(/^recordatorio:/);
    expect(llamada.trigger.type).toBe("date");
  });
  it("cancela lo anterior antes de programar", async () => {
    mock.getAllScheduledNotificationsAsync!.mockResolvedValue([
      { identifier: "recordatorio:entrenar:2026-01-01:18:00" },
      { identifier: "descanso-fin" },
    ]);
    await reprogramarRecordatorios("u1", NORTE, { entrenoHoy: false });
    expect(mock.cancelScheduledNotificationAsync).toHaveBeenCalledWith("recordatorio:entrenar:2026-01-01:18:00");
    expect(mock.cancelScheduledNotificationAsync).not.toHaveBeenCalledWith("descanso-fin");
  });
  it("sin permiso no programa nada", async () => {
    await guardarRecordatorios("u1", NORTE, activos);
    mock.getPermissionsAsync!.mockResolvedValue({ granted: false, canAskAgain: false });
    expect(await reprogramarRecordatorios("u1", NORTE, { entrenoHoy: false })).toBe(0);
    expect(mock.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
  it("apagar todo cancela los programados", async () => {
    mock.getAllScheduledNotificationsAsync!.mockResolvedValue([{ identifier: "recordatorio:comida:2026-01-01:09:00" }]);
    await cancelarRecordatorios();
    expect(mock.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  });
});

describe("textos", () => {
  const base = { id: "1", titulo: null, cuerpo: null, texto: null, autor_nombre: null, autor_apellido: null, semana: null, entrenamiento_id: null, creada_en: "2026-12-14T12:00:00Z", leida_en: null, analisis_id: null, analisis_ok: null };
  it("el fin de servicio dice la cadena y el último día (C-54)", () => {
    expect(textoDeNotificacion({ ...base, tipo: "fin_de_servicio", titulo: "Cadena Norte", semana: "2027-01-15" })).toEqual({
      titulo: "Cadena Norte deja de usar la app",
      bajada: "Descargá tus datos antes del 15 de enero.",
    });
  });

  it("cada tipo tiene su título y bajada", () => {
    expect(textoDeNotificacion({ ...base, tipo: "aviso", titulo: "Cerramos", cuerpo: "A las 18" })).toEqual({ titulo: "Cerramos", bajada: "A las 18" });
    expect(textoDeNotificacion({ ...base, tipo: "comentario", autor_nombre: "Diego", autor_apellido: "Esteban", texto: "Ojo con la rodilla" })).toEqual({
      titulo: "Tu entrenador te comentó",
      bajada: "Diego E.: «Ojo con la rodilla»",
    });
    expect(textoDeNotificacion({ ...base, tipo: "deficit_nutricionista" })).toEqual({ titulo: "Tu nutricionista cambió tus objetivos", bajada: "Tocá para verlos." });
    expect(textoDeNotificacion({ ...base, tipo: "resumen", semana: "2026-12-07" }).titulo).toBe("Tu semana está lista");
    expect(textoDeNotificacion({ ...base, tipo: "analisis_ia", analisis_ok: true }).titulo).toBe("Tu análisis de comida está listo");
    expect(textoDeNotificacion({ ...base, tipo: "meta_profesional", cuerpo: "metas", autor_nombre: "nutri@ejemplo.test" })).toEqual({
      titulo: "Tu profesional cambió tus metas",
      bajada: "nutri@ejemplo.test actualizó tus metas de nutrición.",
    });
    expect(textoDeNotificacion({ ...base, tipo: "meta_profesional", cuerpo: "deficit_habilitado", autor_nombre: "nutri@ejemplo.test" }).bajada).toBe(
      "nutri@ejemplo.test habilitó el objetivo «Bajar grasa» para vos.",
    );
    expect(textoDeNotificacion({ ...base, tipo: "meta_profesional", cuerpo: "deficit_quitado", autor_nombre: "nutri@ejemplo.test" }).bajada).toBe(
      "nutri@ejemplo.test quitó la habilitación de «Bajar grasa». Elegí otro objetivo.",
    );
    expect(textoDeNotificacion({ ...base, tipo: "analisis_ia", analisis_ok: false })).toEqual({ titulo: "No pudimos analizar tu foto", bajada: "Podés cargar la comida a mano" });
  });
  it("dice cuándo llegó", () => {
    const ahora = new Date("2026-12-14T15:00:00Z");
    expect(cuandoLlego("2026-12-14T12:00:00Z", ahora, "America/Argentina/Buenos_Aires")).toBe("Hoy, 9:00");
    expect(cuandoLlego("2026-12-13T12:00:00Z", ahora, "America/Argentina/Buenos_Aires")).toBe("Ayer, 9:00");
  });
});
