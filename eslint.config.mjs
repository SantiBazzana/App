// Configuración ESLint compartida (flat config). Regla dura 5: prohibido `any`.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import importX from "eslint-plugin-import-x";
import globals from "globals";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/.expo/**",
      "**/.turbo/**",
      "**/web-build/**",
      // C-26: web exportada y reportes de las pruebas de punta a punta.
      "e2e/.app-web/**",
      "e2e/test-results/**",
      "e2e/playwright-report/**",
      "**/*.d.ts",
      "**/*.d.mts",
      "**/database.types.ts",
      "design-system/**",
      "supabase/functions/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    // Paquetes compartidos: no pueden importar dependencias que no declaran (design.md, riesgo de hoisting)
    files: ["packages/**/*.{ts,tsx}"],
    plugins: { "import-x": importX },
    rules: {
      "import-x/no-extraneous-dependencies": "error",
    },
  },
);
