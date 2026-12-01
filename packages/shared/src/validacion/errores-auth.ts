/**
 * Tipos de error de autenticación que ve la persona (C-05, design D6), comunes a la app y al
 * panel web; cada uno pone sus textos. Ninguno revela si un email está registrado:
 * "credenciales" cubre contraseña incorrecta y email inexistente.
 */
export type TipoErrorAuth =
  | "credenciales"
  | "sin-verificar"
  | "codigo"
  | "limite"
  | "contrasena-debil"
  | "cancelado"
  | "red"
  | "desconocido";

const POR_CODIGO: Readonly<Record<string, TipoErrorAuth>> = {
  invalid_credentials: "credenciales",
  email_not_confirmed: "sin-verificar",
  otp_expired: "codigo",
  otp_disabled: "codigo",
  over_request_rate_limit: "limite",
  over_email_send_rate_limit: "limite",
  weak_password: "contrasena-debil",
};

/** Traduce un error de Supabase Auth (o de red) a un tipo de la plataforma. */
export function tipoDeErrorAuth(error: unknown): TipoErrorAuth {
  if (error instanceof TypeError) return "red";
  if (typeof error !== "object" || error === null) return "desconocido";
  const { code, status } = error as { code?: unknown; status?: unknown };
  if (typeof code === "string" && POR_CODIGO[code]) return POR_CODIGO[code];
  if (status === 429) return "limite";
  return "desconocido";
}
