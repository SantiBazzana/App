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
