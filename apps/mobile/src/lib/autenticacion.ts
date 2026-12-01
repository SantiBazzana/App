import { emailSchema, type DatosRegistro } from "@app/shared";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import { supabase } from "@/lib/supabase";
import { tipoDeError, type TipoErrorAuth } from "./errores-auth";

/**
 * Servicio de autenticación de la app (C-05). Sin UI: las pantallas solo deciden qué mostrar
 * según el resultado. Las verificaciones del email y la recuperación usan códigos de 6 dígitos (D1).
 */
export type ResultadoAuth = { ok: true; siguiente?: "codigo" } | { ok: false; error: TipoErrorAuth };

const normalizar = (email: string): string => {
  const r = emailSchema.safeParse(email);
  return r.success ? r.data : email.trim().toLowerCase();
};
const fallo = (error: unknown): ResultadoAuth => ({ ok: false, error: tipoDeError(error) });

export async function registrarse(datos: DatosRegistro): Promise<ResultadoAuth> {
  const { error } = await supabase.auth.signUp({
    email: normalizar(datos.email),
    password: datos.contrasena,
    options: {
      data: {
        nombre: datos.nombre,
        apellido: datos.apellido,
        fecha_nacimiento: datos.fechaNacimiento,
        sexo: datos.sexo,
      },
    },
  });
  // Un email ya registrado se trata como un registro nuevo para no revelar la cuenta (D6).
  if (error && error.code !== "user_already_exists") return fallo(error);
  return { ok: true, siguiente: "codigo" };
}

export async function verificarCodigo(email: string, codigo: string): Promise<ResultadoAuth> {
  const { error } = await supabase.auth.verifyOtp({ email: normalizar(email), token: codigo, type: "signup" });
  return error ? fallo(error) : { ok: true };
}

export async function reenviarCodigo(email: string): Promise<ResultadoAuth> {
  const { error } = await supabase.auth.resend({ type: "signup", email: normalizar(email) });
  return error ? fallo(error) : { ok: true };
}

export async function ingresar(email: string, contrasena: string): Promise<ResultadoAuth> {
  const correo = normalizar(email);
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: contrasena });
  if (!error) return { ok: true };
  if (tipoDeError(error) === "sin-verificar") {
    await reenviarCodigo(correo);
    return { ok: true, siguiente: "codigo" };
  }
  return fallo(error);
}

/** Siempre responde igual, exista o no el email (spec "Email no registrado"). */
export async function pedirRecuperacion(email: string): Promise<ResultadoAuth> {
  const { error } = await supabase.auth.resetPasswordForEmail(normalizar(email));
  const tipo = error ? tipoDeError(error) : null;
  return tipo === "limite" || tipo === "red" ? { ok: false, error: tipo } : { ok: true };
}

export async function cambiarContrasenaConCodigo(email: string, codigo: string, nueva: string): Promise<ResultadoAuth> {
  const verificado = await supabase.auth.verifyOtp({ email: normalizar(email), token: codigo, type: "recovery" });
  if (verificado.error) return fallo(verificado.error);
  const { error } = await supabase.auth.updateUser({ password: nueva });
  return error ? fallo(error) : { ok: true };
}

/** Apple nativo (solo iOS, D4): el hash del nonce va a Apple y el nonce crudo a Supabase. */
export async function ingresarConApple(): Promise<ResultadoAuth> {
  const nonce = Crypto.randomUUID();
  const hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let credencial: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credencial = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hash,
    });
  } catch (e) {
    const codigo = (e as { code?: unknown }).code;
    return codigo === "ERR_REQUEST_CANCELED" ? { ok: false, error: "cancelado" } : fallo(e);
  }
  if (!credencial.identityToken) return { ok: false, error: "desconocido" };
  const { error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: credencial.identityToken, nonce });
  if (error) return fallo(error);
  // Apple entrega el nombre solo la primera vez: se guarda para el perfil de la cadena.
  const { givenName, familyName } = credencial.fullName ?? {};
  if (givenName || familyName) {
    await supabase.auth.updateUser({ data: { nombre: givenName ?? null, apellido: familyName ?? null } });
  }
  return { ok: true };
}

export interface ConfigGoogle {
  webClientId: string;
  iosClientId?: string;
}

/** Google nativo (D4). Los IDs de cliente salen de la configuración del cliente. */
export async function ingresarConGoogle(config: ConfigGoogle): Promise<ResultadoAuth> {
  // Carga diferida: el módulo nativo de Google no existe en Expo Go ni en la web; importarlo
  // arriba haría caer cualquier pantalla que use este servicio (registro, ingreso).
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- carga diferida a propósito (ver arriba)
  const google = require("@react-native-google-signin/google-signin") as typeof import("@react-native-google-signin/google-signin");
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = google;
  GoogleSignin.configure(config);
  try {
    await GoogleSignin.hasPlayServices();
    const respuesta = await GoogleSignin.signIn();
    if (!isSuccessResponse(respuesta)) return { ok: false, error: "cancelado" };
    const { idToken, user } = respuesta.data;
    if (!idToken) return { ok: false, error: "desconocido" };
    const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: idToken });
    if (error) return fallo(error);
    if (user.givenName || user.familyName) {
      await supabase.auth.updateUser({ data: { nombre: user.givenName ?? null, apellido: user.familyName ?? null } });
    }
    return { ok: true };
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) {
      return { ok: false, error: "cancelado" };
    }
    return fallo(e);
  }
}
