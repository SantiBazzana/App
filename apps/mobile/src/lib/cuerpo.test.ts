const mockRpc = jest.fn();
const mockRemove = jest.fn();
const mockUpload = jest.fn();
const mockSignedUrls = jest.fn();
const mockHayRed = jest.fn();

jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    storage: { from: () => ({ remove: (...a: unknown[]) => mockRemove(...a), upload: (...a: unknown[]) => mockUpload(...a), createSignedUrls: (...a: unknown[]) => mockSignedUrls(...a) }) },
  },
}));
jest.mock("@/offline/red", () => ({ hayRed: () => mockHayRed() }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "c3400000-0000-4000-8000-0000000000f1" }));
jest.mock("expo-image-manipulator", () => ({ manipulateAsync: jest.fn(async () => ({ uri: "file:///chica.jpg" })), SaveFormat: { JPEG: "jpeg" } }));

// eslint-disable-next-line import/first
import { borrarFoto, guardarMedicion, mensajeDeCuerpo, subirFoto, archivarZona, edadParaFotos } from "./cuerpo";

const GIM = "b0000000-0000-4000-8000-000000000001";
const ZONA = "c3400000-0000-4000-8000-0000000000a1";

beforeEach(() => {
  jest.clearAllMocks();
  mockHayRed.mockResolvedValue(true);
  mockRpc.mockResolvedValue({ data: null, error: null });
  mockRemove.mockResolvedValue({ error: null });
  mockUpload.mockResolvedValue({ error: null });
  global.fetch = jest.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(4) })) as unknown as typeof fetch;
});

describe("lib/cuerpo — errores", () => {
  it("traduce los códigos de la base y deja uno genérico para los desconocidos", () => {
    expect(mensajeDeCuerpo("VALOR_FUERA_DE_RANGO")).toMatch(/rango|valor/i);
    expect(mensajeDeCuerpo("FOTOS_SOLO_MAYORES")).toMatch(/18/);
    expect(mensajeDeCuerpo("ALGO_RARO")).toMatch(/probá/i);
  });
});

describe("lib/cuerpo — guardar medición", () => {
  it("manda los valores a guardar_medida con la fecha y la nota", async () => {
    const r = await guardarMedicion(GIM, { fecha: "2026-12-15", peso_kg: 70, zonas: { [ZONA]: 14.5 }, nota: "en ayunas" });
    expect(r).toEqual({ ok: true });
    expect(mockRpc).toHaveBeenCalledWith("guardar_medida", {
      p_gimnasio: GIM,
      p_fecha: "2026-12-15",
      p_valores: { peso_kg: 70, grasa_pct: null, cintura_cm: null, cadera_cm: null, brazo_cm: null, pierna_cm: null, zonas: { [ZONA]: 14.5 } },
      p_nota: "en ayunas",
    });
  });

  it("sin conexión no llama a la base", async () => {
    mockHayRed.mockResolvedValue(false);
    const r = await guardarMedicion(GIM, { fecha: "2026-12-15", peso_kg: 70 });
    expect(r).toMatchObject({ ok: false, codigo: "SIN_CONEXION" });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("devuelve el código de la base cuando rechaza", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "VALOR_FUERA_DE_RANGO" } });
    expect(await guardarMedicion(GIM, { fecha: "2026-12-15", peso_kg: 70 })).toMatchObject({ ok: false, codigo: "VALOR_FUERA_DE_RANGO" });
  });

  it("archivar una zona dice si quedó archivada o se borró", async () => {
    mockRpc.mockResolvedValue({ data: "borrada", error: null });
    expect(await archivarZona(ZONA)).toEqual({ ok: true, dato: "borrada" });
  });
});

describe("lib/cuerpo — fotos de progreso", () => {
  const foto = { uri: "file:///grande.jpg", width: 3000, height: 4000 };

  it("registra, sube a la ruta que fijó la base y confirma", async () => {
    mockRpc.mockImplementation(async (nombre: string) =>
      nombre === "registrar_foto_progreso"
        ? { data: { id: "c3400000-0000-4000-8000-0000000000f1", storage_path: "u/g/f.jpg" }, error: null }
        : { data: null, error: null },
    );
    const r = await subirFoto(GIM, foto, "2026-12-15", "frente");
    expect(r).toEqual({ ok: true });
    expect(mockRpc.mock.calls.map((c) => c[0])).toEqual(["registrar_foto_progreso", "confirmar_foto_progreso"]);
    expect(mockUpload).toHaveBeenCalledWith("u/g/f.jpg", expect.anything(), { contentType: "image/jpeg" });
  });

  it("si la subida falla, borra la fila y no confirma", async () => {
    mockRpc.mockImplementation(async (nombre: string) =>
      nombre === "registrar_foto_progreso" ? { data: { id: "c3400000-0000-4000-8000-0000000000f1", storage_path: "u/g/f.jpg" }, error: null } : { data: null, error: null },
    );
    mockUpload.mockResolvedValue({ error: { message: "x" } });
    const r = await subirFoto(GIM, foto, "2026-12-15", null);
    expect(r).toMatchObject({ ok: false });
    expect(mockRpc.mock.calls.map((c) => c[0])).toEqual(["registrar_foto_progreso", "borrar_foto_progreso"]);
  });

  it("si la base rechaza el registro (menor, tope de fotos), no sube nada", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "FOTOS_SOLO_MAYORES" } });
    expect(await subirFoto(GIM, foto, "2026-12-15", "perfil")).toMatchObject({ ok: false, codigo: "FOTOS_SOLO_MAYORES" });
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("borrar quita primero el archivo y después la fila", async () => {
    const orden: string[] = [];
    mockRemove.mockImplementation(async () => { orden.push("archivo"); return { error: null }; });
    mockRpc.mockImplementation(async () => { orden.push("fila"); return { data: null, error: null }; });
    expect(await borrarFoto("c3400000-0000-4000-8000-0000000000f1", "u/g/f.jpg")).toEqual({ ok: true });
    expect(orden).toEqual(["archivo", "fila"]);
  });

  it("si no puede borrar el archivo, deja la fila para reintentar", async () => {
    mockRemove.mockResolvedValue({ error: { message: "x" } });
    expect(await borrarFoto("c3400000-0000-4000-8000-0000000000f1", "u/g/f.jpg")).toMatchObject({ ok: false });
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

describe("lib/cuerpo — edad para las fotos", () => {
  it("las fotos son solo para mayores de 18, aun con autorización del tutor", () => {
    expect(edadParaFotos({ fechaNacimiento: "2000-01-01", tutorAutorizadoEn: null }, "2026-12-15")).toBe("mayor");
    expect(edadParaFotos({ fechaNacimiento: "2010-01-01", tutorAutorizadoEn: "2026-01-01T00:00:00Z" }, "2026-12-15")).toBe("menor");
    expect(edadParaFotos({ fechaNacimiento: null, tutorAutorizadoEn: null }, "2026-12-15")).toBe("sin_fecha");
  });
});
