import { defineConfig } from "vitest/config";

// C-25 (D8): las Edge Functions se prueban desde afuera, por HTTP, contra la Supabase local con las
// funciones servidas (`supabase start` las sirve). `pnpm test:funciones`.
export default defineConfig({
  test: {
    root: import.meta.dirname,
    include: ["_tests/**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
