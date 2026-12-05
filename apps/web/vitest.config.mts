import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests unitarios del panel. Los de integración (`*.integracion.test.ts`) van aparte, con la base levantada.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.ts"],
    exclude: ["src/**/*.integracion.test.ts", "node_modules/**"],
  },
});
