// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");
const tseslint = require("typescript-eslint");

module.exports = defineConfig([
  expoConfig,
  {
    files: ["**/*.ts", "**/*.tsx"],
    plugins: { "@typescript-eslint": tseslint.plugin },
    rules: {
      // Regla dura 5
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // Regla dura 9: ningún color hardcodeado en la app; todo sale de useApariencia() (tokens).
    files: ["src/**/*.ts", "src/**/*.tsx"],
    ignores: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]",
          message: "No hardcodees colores: usá los tokens de useApariencia() (regla dura 9).",
        },
        {
          selector: "Literal[value=/^rgba?\\(/]",
          message: "No hardcodees colores: usá los tokens de useApariencia() (regla dura 9).",
        },
      ],
    },
  },
  {
    ignores: ["dist/*", ".expo/*", "expo-env.d.ts", "jest.setup.ts"],
  },
]);
