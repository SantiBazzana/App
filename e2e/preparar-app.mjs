// C-26: exporta la web de la app (Expo) apuntando a la Supabase local, en e2e/.app-web.
//   pnpm --filter @app/e2e preparar
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { CARPETA_APP, CLAVE_PUBLICA, PUERTO_PANEL, SUPABASE_URL } from "./entorno.mjs";

const movil = fileURLToPath(new URL("../apps/mobile/", import.meta.url));
const salida = fileURLToPath(CARPETA_APP);

const r = spawnSync("pnpm", ["exec", "expo", "export", "--platform", "web", "--output-dir", salida], {
  cwd: movil,
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    EXPO_PUBLIC_SUPABASE_URL: SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_ANON_KEY: CLAVE_PUBLICA,
    // C-31: los enlaces compartidos apuntan al panel de las pruebas.
    EXPO_PUBLIC_SITIO_URL: `http://localhost:${PUERTO_PANEL}`,
    // Sin Sentry en las pruebas.
    EXPO_PUBLIC_SENTRY_DSN: "",
  },
});
process.exit(r.status ?? 1);
