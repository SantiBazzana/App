import { analizarFoto, confirmarComida } from "@/lib/foto-plato";

// Subida y análisis (C-29, D2): qué queda en la base y en Storage según dónde falle.

type Respuesta = { data: unknown; error: unknown };

const mockPasos: string[] = [];
const mockServidor: { subida: unknown; invocacion: Respuesta; analisis: { estado: string }[]; rpc: Respuesta } = {
  subida: null,
  invocacion: { data: { estado: "ok" }, error: null },
  analisis: [],
  rpc: { data: null, error: null },
};

jest.mock("@/offline/red", () => ({ hayRed: async () => true }));
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  manipulateAsync: jest.fn(async () => ({ uri: "file:///chica.jpg" })),
}));
jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: (tabla: string) => ({
      insert: () => ({ select: () => ({ single: async () => (mockPasos.push("alta"), { data: { storage_path: "yo/norte/f.jpg" }, error: null }) }) }),
      delete: () => ({ eq: async () => (mockPasos.push("borrar-fila"), { error: null }) }),
      select: () => ({ eq: () => ({ limit: async () => (mockPasos.push(`leer-${tabla}`), { data: mockServidor.analisis, error: null }) }) }),
    }),
    storage: {
      from: () => ({
        upload: async () => (mockPasos.push("subir"), { error: mockServidor.subida }),
        remove: async (rutas: string[]) => (mockPasos.push(`borrar-archivo ${rutas[0]}`), { error: null }),
      }),
    },
    functions: { invoke: async () => (mockPasos.push("analizar"), mockServidor.invocacion) },
    rpc: async () => mockServidor.rpc,
  },
}));

const errorDeFuncion = (codigo: string) => ({ context: { json: async () => ({ error: { codigo } }) } });
const analizar = () => analizarFoto("norte", { uri: "file:///grande.jpg", width: 3000, height: 2000 }, "2026-12-14", "almuerzo");

beforeEach(() => {
  mockPasos.length = 0;
  mockServidor.subida = null;
  mockServidor.invocacion = { data: { estado: "ok" }, error: null };
  mockServidor.analisis = [];
  mockServidor.rpc = { data: null, error: null };
  globalThis.fetch = jest.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(4) })) as unknown as typeof fetch;
});

describe("analizarFoto", () => {
  it("registra, sube y recién entonces pide el análisis", async () => {
    expect(await analizar()).toMatchObject({ ok: true, analisis: "listo" });
    expect(mockPasos).toEqual(["alta", "subir", "analizar"]);
  });

  it("si queda en la cola lo informa", async () => {
    mockServidor.invocacion = { data: { estado: "reintentando" }, error: null };
    expect(await analizar()).toMatchObject({ ok: true, analisis: "reintentando" });
  });

  it("si la subida falla borra la fila y no pide nada", async () => {
    mockServidor.subida = { message: "no" };
    expect(await analizar()).toEqual({ ok: false, codigo: "ERROR" });
    expect(mockPasos).toEqual(["alta", "subir", "borrar-fila"]);
  });

  it("sin cupo no deja nada colgado", async () => {
    mockServidor.invocacion = { data: null, error: errorDeFuncion("CUOTA_AGOTADA") };
    expect(await analizar()).toEqual({ ok: false, codigo: "CUOTA_AGOTADA" });
    expect(mockPasos.slice(-2)).toEqual(["borrar-archivo yo/norte/f.jpg", "borrar-fila"]);
  });

  it("si el análisis llegó a reservarse conserva la foto y muestra su estado", async () => {
    mockServidor.invocacion = { data: null, error: errorDeFuncion("JSON_INVALIDO") };
    mockServidor.analisis = [{ estado: "error" }];
    expect(await analizar()).toMatchObject({ ok: true, analisis: "error" });
    expect(mockPasos).not.toContain("borrar-fila");
  });
});

describe("confirmarComida", () => {
  it("borra el archivo cuando la base descartó la foto porque el momento ya tenía una", async () => {
    mockServidor.rpc = { data: { fotoVinculada: false, archivoABorrar: "yo/norte/f.jpg" }, error: null };
    expect(await confirmarComida("f", "2026-12-14", "almuerzo", [])).toEqual({ ok: true });
    expect(mockPasos).toEqual(["borrar-archivo yo/norte/f.jpg"]);
  });

  it("traduce el rechazo de la base a un texto y no borra nada", async () => {
    mockServidor.rpc = { data: null, error: { message: "FOTO_NO_DISPONIBLE" } };
    expect(await confirmarComida("f", "2026-12-14", "almuerzo", [])).toMatchObject({ ok: false, mensaje: "Esta foto ya no está para revisar." });
    expect(mockPasos).toEqual([]);
  });
});
