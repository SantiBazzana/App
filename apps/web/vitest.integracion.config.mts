import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// C-08 (tarea 3.9): contra la Supabase local real y su Mailpit, sin mocks de la base (regla dura 8).
// `pnpm --filter web test:integracion` con `supabase start` corriendo.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.integracion.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
