import * as Sentry from "@sentry/nextjs";
import { opcionesObservabilidad } from "@app/shared";

/**
 * C-26 (D5): Sentry en el servidor del panel, solo si hay DSN (NEXT_PUBLIC_SENTRY_DSN).
 * El filtro de privacidad es el mismo que en la app (@app/shared).
 */
export function register(): void {
  const opciones = opcionesObservabilidad({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    entorno: process.env.NEXT_PUBLIC_ENTORNO,
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
    cadena: "panel",
  });
  if (opciones) Sentry.init(opciones);
}

export const onRequestError = Sentry.captureRequestError;
