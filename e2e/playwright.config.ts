import { defineConfig, devices } from "@playwright/test";
import { PUERTO_APP } from "./entorno.mjs";

/**
 * C-26 (D2): pruebas de humo de punta a punta sobre la web exportada de la app, contra la Supabase
 * local (base, Auth, Mailpit y Edge Functions servidas). Antes de correrlas:
 *
 *   pnpm db:start && pnpm exec supabase functions serve   (en otra terminal)
 *   pnpm --filter @app/e2e preparar                         (exporta la web de la app)
 *   pnpm --filter @app/e2e test:e2e
 *
 * Localmente se puede usar el Chrome instalado en lugar del Chromium de Playwright: E2E_CANAL=chrome.
 */
export default defineConfig({
  testDir: "./pruebas",
  // Las pruebas comparten la base local: una a la vez.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Pixel 7"],
    // La web de la app usa mouse; el tamaño de teléfono alcanza.
    hasTouch: false,
    isMobile: false,
    channel: process.env.E2E_CANAL,
    baseURL: `http://127.0.0.1:${PUERTO_APP}`,
    locale: "es-AR",
    timezoneId: "America/Argentina/Buenos_Aires",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node servir-app.mjs",
    url: `http://127.0.0.1:${PUERTO_APP}`,
    reuseExistingServer: !process.env.CI,
  },
});
