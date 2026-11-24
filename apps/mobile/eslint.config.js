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
    ignores: ["dist/*", ".expo/*", "expo-env.d.ts"],
  },
]);
