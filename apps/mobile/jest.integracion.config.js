// C-15 (tarea 8.3): tests de integración contra la Supabase local. Sin el preset de jest-expo, que
// reemplaza `fetch` por el de Expo con el módulo nativo simulado: acá hace falta el `fetch` real de Node.
/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  testMatch: ["**/src/**/*.integracion.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  transform: { "\.[jt]sx?$": ["babel-jest", { presets: ["babel-preset-expo"] }] },
};
