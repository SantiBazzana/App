import { mensajeDeError, tipoDeError } from "./errores-auth";

// --- Dobles de Supabase y de los módulos nativos ---
const mockAuth = {
  signUp: jest.fn(),
  verifyOtp: jest.fn(),
  resend: jest.fn(),
  signInWithPassword: jest.fn(),
  resetPasswordForEmail: jest.fn(),
  updateUser: jest.fn(),
  signInWithIdToken: jest.fn(),
};
jest.mock("@/lib/supabase", () => ({ supabase: { auth: mockAuth } }));

const mockApple = { signInAsync: jest.fn(), isAvailableAsync: jest.fn(async () => true) };
jest.mock("expo-apple-authentication", () => ({
  ...mockApple,
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  randomUUID: () => "nonce-crudo",
  digestStringAsync: jest.fn(async (_alg: string, texto: string) => `sha256(${texto})`),
}));
const mockGoogle = { configure: jest.fn(), hasPlayServices: jest.fn(async () => true), signIn: jest.fn() };
jest.mock("@react-native-google-signin/google-signin", () => ({
  GoogleSignin: mockGoogle,
  isSuccessResponse: (r: { type: string }) => r.type === "success",
  isErrorWithCode: (e: unknown) => typeof e === "object" && e !== null && "code" in e,
  statusCodes: { SIGN_IN_CANCELLED: "CANCELADO", IN_PROGRESS: "EN_CURSO" },
}));

// Se carga después de definir los dobles (los `import` se ejecutan antes que el resto del archivo).
let auth: typeof import("./autenticacion");
beforeAll(() => {
  auth = jest.requireActual<typeof import("./autenticacion")>("./autenticacion");
});

const errorSupabase = (code: string, status = 400) => ({ name: "AuthApiError", code, status, message: code });
const DATOS = {
  nombre: "Dolores",
  apellido: "Socia",
  fechaNacimiento: "1996-01-15",
  sexo: "femenino",
  email: "dolores@ejemplo.test",
  contrasena: "Entrena2026",
} as const;

beforeEach(() => jest.clearAllMocks());

describe("tipoDeError y mensajeDeError (design D6)", () => {
  it.each([
    ["invalid_credentials", "credenciales", "El email o la contraseña no son correctos."],
    ["email_not_confirmed", "sin-verificar", "Te falta confirmar tu email. Te mandamos un código nuevo."],
    ["otp_expired", "codigo", "El código no es válido o venció. Pedí uno nuevo."],
    ["over_request_rate_limit", "limite", "Demasiados intentos. Esperá unos minutos y probá de nuevo."],
    ["over_email_send_rate_limit", "limite", "Demasiados intentos. Esperá unos minutos y probá de nuevo."],
    ["weak_password", "contrasena-debil", "La contraseña necesita 8 o más caracteres, con letras y números."],
  ])("%s → %s", (codigo, tipo, mensaje) => {
    expect(tipoDeError(errorSupabase(codigo))).toBe(tipo);
    expect(mensajeDeError(tipoDeError(errorSupabase(codigo)))).toBe(mensaje);
  });

  it("un 429 sin código también es límite de intentos", () => {
    expect(tipoDeError({ name: "AuthApiError", status: 429, message: "x" })).toBe("limite");
  });

  it("un error de red se distingue y uno desconocido no revela detalles", () => {
    expect(tipoDeError(new TypeError("Network request failed"))).toBe("red");
    expect(mensajeDeError("red")).toBe("No hay conexión. Revisá tu internet y probá de nuevo.");
    expect(mensajeDeError(tipoDeError({ code: "algo_raro" }))).toBe("Algo salió mal. Probá de nuevo en un rato.");
  });
});

describe("Requirement: Registro con email y contraseña", () => {
  it("Registro válido: manda los datos como metadatos y pide el código", async () => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    expect(await auth.registrarse(DATOS)).toEqual({ ok: true, siguiente: "codigo" });
    expect(mockAuth.signUp).toHaveBeenCalledWith({
      email: "dolores@ejemplo.test",
      password: "Entrena2026",
      options: { data: { nombre: "Dolores", apellido: "Socia", fecha_nacimiento: "1996-01-15", sexo: "femenino" } },
    });
  });

  it("Email ya registrado: se comporta igual que un registro nuevo (no revela la cuenta)", async () => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: errorSupabase("user_already_exists", 422) });
    expect(await auth.registrarse(DATOS)).toEqual({ ok: true, siguiente: "codigo" });
  });

  it("Contraseña débil según el servidor", async () => {
    mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: errorSupabase("weak_password", 422) });
    expect(await auth.registrarse(DATOS)).toEqual({ ok: false, error: "contrasena-debil" });
  });
});

describe("Requirement: Verificación del email con un código", () => {
  it("Código correcto", async () => {
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: {} }, error: null });
    expect(await auth.verificarCodigo("dolores@ejemplo.test", "123456")).toEqual({ ok: true });
    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: "dolores@ejemplo.test", token: "123456", type: "signup" });
  });

  it("Código incorrecto", async () => {
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: null }, error: errorSupabase("otp_expired", 403) });
    expect(await auth.verificarCodigo("dolores@ejemplo.test", "000000")).toEqual({ ok: false, error: "codigo" });
  });

  it("Pedir otro código", async () => {
    mockAuth.resend.mockResolvedValue({ error: null });
    expect(await auth.reenviarCodigo("dolores@ejemplo.test")).toEqual({ ok: true });
    expect(mockAuth.resend).toHaveBeenCalledWith({ type: "signup", email: "dolores@ejemplo.test" });
  });
});

describe("Requirement: Inicio de sesión con email y contraseña", () => {
  it("Datos correctos", async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ data: { session: {} }, error: null });
    expect(await auth.ingresar(" Dolores@Ejemplo.test ", "Entrena2026")).toEqual({ ok: true });
    expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: "dolores@ejemplo.test", password: "Entrena2026" });
  });

  it("Ingreso sin verificar: reenvía el código y pide verificarlo", async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: errorSupabase("email_not_confirmed") });
    mockAuth.resend.mockResolvedValue({ error: null });
    expect(await auth.ingresar("dolores@ejemplo.test", "Entrena2026")).toEqual({ ok: true, siguiente: "codigo" });
    expect(mockAuth.resend).toHaveBeenCalledWith({ type: "signup", email: "dolores@ejemplo.test" });
  });

  it("Contraseña incorrecta y email inexistente: el mismo error", async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: errorSupabase("invalid_credentials") });
    expect(await auth.ingresar("dolores@ejemplo.test", "Mala1234")).toEqual({ ok: false, error: "credenciales" });
  });
});

describe("Requirement: Recuperación de la contraseña", () => {
  it("Email no registrado: responde igual que uno registrado", async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    expect(await auth.pedirRecuperacion("no.existe@ejemplo.test")).toEqual({ ok: true });
  });

  it("Recuperación completa: verifica el código y cambia la contraseña", async () => {
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: {} }, error: null });
    mockAuth.updateUser.mockResolvedValue({ data: {}, error: null });
    expect(await auth.cambiarContrasenaConCodigo("dolores@ejemplo.test", "654321", "Nueva2026x")).toEqual({ ok: true });
    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: "dolores@ejemplo.test", token: "654321", type: "recovery" });
    expect(mockAuth.updateUser).toHaveBeenCalledWith({ password: "Nueva2026x" });
  });

  it("Código de recuperación inválido: no cambia la contraseña", async () => {
    mockAuth.verifyOtp.mockResolvedValue({ data: { session: null }, error: errorSupabase("otp_expired", 403) });
    expect(await auth.cambiarContrasenaConCodigo("dolores@ejemplo.test", "000000", "Nueva2026x")).toEqual({ ok: false, error: "codigo" });
    expect(mockAuth.updateUser).not.toHaveBeenCalled();
  });
});

describe("Requirement: Inicio de sesión con Google y Apple", () => {
  it("Primer ingreso con Apple: usa nonce (hash a Apple, crudo a Supabase) y guarda el nombre", async () => {
    mockApple.signInAsync.mockResolvedValue({ identityToken: "token-apple", fullName: { givenName: "Ana", familyName: "Apple" } });
    mockAuth.signInWithIdToken.mockResolvedValue({ data: { session: {} }, error: null });
    mockAuth.updateUser.mockResolvedValue({ data: {}, error: null });
    expect(await auth.ingresarConApple()).toEqual({ ok: true });
    expect(mockApple.signInAsync).toHaveBeenCalledWith(expect.objectContaining({ nonce: "sha256(nonce-crudo)" }));
    expect(mockAuth.signInWithIdToken).toHaveBeenCalledWith({ provider: "apple", token: "token-apple", nonce: "nonce-crudo" });
    expect(mockAuth.updateUser).toHaveBeenCalledWith({ data: { nombre: "Ana", apellido: "Apple" } });
  });

  it("Ingreso cancelado con Apple: sin error visible", async () => {
    mockApple.signInAsync.mockRejectedValue({ code: "ERR_REQUEST_CANCELED" });
    expect(await auth.ingresarConApple()).toEqual({ ok: false, error: "cancelado" });
    expect(mockAuth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it("Ingreso con Google", async () => {
    mockGoogle.signIn.mockResolvedValue({ type: "success", data: { idToken: "token-google", user: { givenName: "Gabi", familyName: "Google" } } });
    mockAuth.signInWithIdToken.mockResolvedValue({ data: { session: {} }, error: null });
    expect(await auth.ingresarConGoogle({ webClientId: "web.apps", iosClientId: "ios.apps" })).toEqual({ ok: true });
    expect(mockGoogle.configure).toHaveBeenCalledWith({ webClientId: "web.apps", iosClientId: "ios.apps" });
    expect(mockAuth.signInWithIdToken).toHaveBeenCalledWith({ provider: "google", token: "token-google" });
  });

  it("Ingreso cancelado con Google: sin error visible", async () => {
    mockGoogle.signIn.mockResolvedValue({ type: "cancelled", data: null });
    expect(await auth.ingresarConGoogle({ webClientId: "web.apps" })).toEqual({ ok: false, error: "cancelado" });
  });
});
