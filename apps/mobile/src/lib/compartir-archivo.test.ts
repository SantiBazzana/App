import { compartirArchivo } from "./compartir-archivo";

// C-19 y C-32: el archivo pasa por la caché; el informe (datos de salud) se borra al terminar.
const mockHechos: string[] = [];
jest.mock("expo-file-system", () => ({
  Paths: { cache: "cache" },
  File: class {
    uri: string;
    constructor(carpeta: string, nombre: string) {
      this.uri = `${carpeta}/${nombre}`;
    }
    create = () => void mockHechos.push("crear");
    write = async () => void mockHechos.push("escribir");
    delete = () => void mockHechos.push("borrar");
  },
}));
const mockCompartir = jest.fn();
jest.mock("expo-sharing", () => ({ shareAsync: (...args: unknown[]) => mockCompartir(...args) }));

const archivo = { nombre: "a.pdf", contenido: new Uint8Array([1]), mimeType: "application/pdf", uti: "com.adobe.pdf", titulo: "Informe PDF" };

beforeEach(() => {
  mockHechos.length = 0;
  mockCompartir.mockReset().mockImplementation(async () => void mockHechos.push("compartir"));
});

describe("compartirArchivo", () => {
  it("borra el archivo de la caché al cerrar la hoja", async () => {
    await compartirArchivo({ ...archivo, borrarAlTerminar: true });
    expect(mockHechos).toEqual(["crear", "escribir", "compartir", "borrar"]);
  });

  it("también lo borra si compartir falla", async () => {
    mockCompartir.mockRejectedValue(new Error("sin apps"));
    await expect(compartirArchivo({ ...archivo, borrarAlTerminar: true })).rejects.toThrow("sin apps");
    expect(mockHechos).toEqual(["crear", "escribir", "borrar"]);
  });

  it("sin pedirlo, lo deja (exportar historial)", async () => {
    await compartirArchivo(archivo);
    expect(mockHechos).not.toContain("borrar");
  });
});
