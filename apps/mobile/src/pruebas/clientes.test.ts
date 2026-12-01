import { CLIENTES, clientePorId, esquemaCliente } from "../../clientes";

describe("Configuración por cliente (C-51, D5)", () => {
  it("todos los clientes cumplen el esquema", () => {
    for (const cliente of Object.values(CLIENTES)) {
      expect(esquemaCliente.safeParse(cliente).success).toBe(true);
    }
  });

  it("cada cliente tiene identificadores de tienda y cadena propios", () => {
    const lista = Object.values(CLIENTES);
    const unicos = (valores: string[]) => new Set(valores).size === valores.length;
    expect(unicos(lista.map((c) => c.ios.bundleIdentifier))).toBe(true);
    expect(unicos(lista.map((c) => c.android.package))).toBe(true);
    expect(unicos(lista.map((c) => c.slugCadena))).toBe(true);
  });

  it("existen los clientes de desarrollo de las cadenas del seed", () => {
    expect(clientePorId("desarrollo-norte").slugCadena).toBe("cadena-norte");
    expect(clientePorId("desarrollo-sur").slugCadena).toBe("cadena-sur");
  });

  it("un cliente inexistente falla con un mensaje claro", () => {
    expect(() => clientePorId("no-existe")).toThrow(/APP_CLIENTE/);
  });

  it("rechaza un color de acento inválido", () => {
    const valido = clientePorId("desarrollo-norte");
    expect(esquemaCliente.safeParse({ ...valido, colorAcento: "naranja" }).success).toBe(false);
  });
});
