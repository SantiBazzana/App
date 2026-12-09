import * as Sentry from "@sentry/nextjs";
import { opcionesObservabilidad } from "@app/shared";

// C-26 (D5): Sentry en el navegador, solo si hay DSN. Sin grabación de sesión.
const opciones = opcionesObservabilidad({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  entorno: process.env.NEXT_PUBLIC_ENTORNO,
  // Vercel expone el commit al navegador con este nombre.
  version: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local",
  cadena: "panel",
});
if (opciones) Sentry.init(opciones);

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
