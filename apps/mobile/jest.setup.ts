// Mocks de módulos nativos para los tests (jest-expo no los trae).
jest.mock("expo-secure-store", () => {
  const datos = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => datos.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => void datos.set(k, v)),
    deleteItemAsync: jest.fn(async (k: string) => void datos.delete(k)),
  };
});

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

// C-15 (D13): la base local de la app es el mismo SQLite, en memoria con sql.js; expo-sqlite es nativo.
jest.mock("./src/offline/base/abrir-base", () => ({
  abrirBase: async () => {
    const { crearBaseLocal } = jest.requireActual("./src/offline/base/base-local");
    const { abrirMotorSqlJs } = jest.requireActual("./src/offline/base/motor-sqljs");
    return crearBaseLocal(await abrirMotorSqlJs());
  },
}));

// C-15 (D4): el id del dispositivo y los de la sesión local salen de randomUUID, que es nativo.
jest.mock("expo-crypto", () => ({
  ...jest.requireActual("expo-crypto"),
  randomUUID: () => jest.requireActual<typeof import("node:crypto")>("node:crypto").randomUUID(),
}));

// C-15 (D9): sin red por defecto, para que ningún test de pantalla le hable al servidor al arrancar.
jest.mock("expo-network", () => ({
  getNetworkStateAsync: jest.fn(async () => ({ isConnected: false, isInternetReachable: false })),
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
}));

// C-15 (D10): las fotos del entreno usan archivos del teléfono; los tests inyectan los suyos.
jest.mock("expo-file-system", () => ({ Directory: jest.fn(), File: jest.fn(), Paths: { document: {} } }));

// Cliente del build (C-51): en los tests, el de desarrollo de "Cadena Norte" del seed.
jest.mock("expo-constants", () => {
  const real = jest.requireActual("expo-constants");
  const constantes = real.default ?? real;
  const { clientePorId } = jest.requireActual("./clientes/index.ts");
  const original = constantes.expoConfig;
  const expoConfig = { ...(original ?? {}), extra: { ...(original?.extra ?? {}), cliente: clientePorId("desarrollo-norte") } };
  // `expoConfig` es un getter no configurable: se intercepta con un Proxy en vez de redefinirlo.
  const conCliente = new Proxy(constantes, {
    get: (objetivo, propiedad, receptor) => (propiedad === "expoConfig" ? expoConfig : Reflect.get(objetivo, propiedad, receptor)),
  });
  return { ...real, __esModule: true, default: conCliente };
});
