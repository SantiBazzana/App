import { defineConfig, devices } from "@playwright/test";
import { PUERTO_PANEL } from "./entorno.mjs";

/**
 * C-35 (tarea 6.1): pruebas de punta a punta del panel web (`apps/web`) contra la Supabase local.
 * Levanta el panel en modo desarrollo en su propio puerto (o reusa uno que ya esté corriendo).
 *
 *   pnpm db:start
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * La prueba de la persona staff de dos cadenas necesita SUPABASE_SERVICE_ROLE_KEY (local) para crearla.
 */
export default defineConfig({
  testDir: "./panel",
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    viewport: { width: 1440, height: 900 },
    channel: process.env.E2E_CANAL,
    // `localhost` y no 127.0.0.1: el servidor de desarrollo de Next bloquea sus recursos a otros orígenes.
    baseURL: `http://localhost:${PUERTO_PANEL}`,
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `pnpm --filter web dev --port ${PUERTO_PANEL}`,
    // Los enlaces de los mails tienen que volver a este servidor, no al puerto 3000 de desarrollo.
    env: { NEXT_PUBLIC_SITIO_URL: `http://localhost:${PUERTO_PANEL}` },
    url: `http://localhost:${PUERTO_PANEL}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
