import { buscarPorCodigo, borradorACampos, leerBorrador, textoBorrador } from "./codigo-barras";

// C-45: escaneo de código de barras en la app. La red y la base se reemplazan por dobles
// (los cálculos y el contrato son los reales de @app/shared).

const mock: {
  red: boolean;
  rpc: { data: unknown; error: { message: string; code?: string } | null };
  invocacion: { data: unknown; error: unknown };
  llamadas: string[];
} = { red: true, rpc: { data: [], error: null }, invocacion: { data: null, error: null }, llamadas: [] };

jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: async (nombre: string) => (mock.llamadas.push(`rpc ${nombre}`), mock.rpc),
    functions: { invoke: async () => (mock.llamadas.push("invoke"), mock.invocacion) },
  },
}));
jest.mock("@/offline/red", () => ({ hayRed: async () => mock.red }));

const ALIMENTO = "11111111-1111-4111-8111-111111111111";
const CODIGO = "7790742014122";
const errorDeFuncion = (codigo: string) => ({ context: { json: async () => ({ error: { codigo } }) } });

beforeEach(() => {
  mock.red = true;
  mock.rpc = { data: [], error: null };
  mock.invocacion = { data: null, error: null };
  mock.llamadas = [];
});

describe("Requirement: Escanear un código de barras", () => {
  it("un código que no es EAN/UPC válido se rechaza sin salir a la red", async () => {
    expect(await buscarPorCodigo("norte", "7790580143702")).toMatchObject({ ok: false, codigo: "CODIGO_INVALIDO" });
    expect(await buscarPorCodigo("norte", "hola")).toMatchObject({ ok: false, codigo: "CODIGO_INVALIDO" });
    expect(mock.llamadas).toEqual([]);
  });

  it("sin conexión avisa y no consulta", async () => {
    mock.red = false;
    expect(await buscarPorCodigo("norte", CODIGO)).toMatchObject({ ok: false, codigo: "SIN_CONEXION" });
    expect(mock.llamadas).toEqual([]);
  });

  it("si ya está en la base, no llama a Open Food Facts", async () => {
    mock.rpc = { data: [{ id: ALIMENTO, origen: "base", fuente: "open_food_facts" }], error: null };
    expect(await buscarPorCodigo("norte", CODIGO)).toEqual({ ok: true, dato: { tipo: "encontrado", alimentoId: ALIMENTO, origen: "base" } });
    expect(mock.llamadas).toEqual(["rpc buscar_por_codigo_barras"]);
  });

  it("normaliza un UPC-A de 12 dígitos antes de buscar", async () => {
    mock.rpc = { data: [{ id: ALIMENTO, origen: "propio" }], error: null };
    const r = await buscarPorCodigo("norte", "036000291452");
    expect(r).toMatchObject({ ok: true, dato: { tipo: "encontrado", origen: "propio" } });
  });

  it("si la base no lo tiene, lo busca en la función y devuelve el producto guardado", async () => {
    mock.invocacion = { data: { estado: "encontrado", alimento_id: ALIMENTO, origen: "open_food_facts" }, error: null };
    expect(await buscarPorCodigo("norte", CODIGO)).toEqual({ ok: true, dato: { tipo: "encontrado", alimentoId: ALIMENTO, origen: "open_food_facts" } });
    expect(mock.llamadas).toEqual(["rpc buscar_por_codigo_barras", "invoke"]);
  });

  it("incompleto vuelve como borrador con lo que falta", async () => {
    const borrador = { codigo: CODIGO, nombre: "Gelatina uva", marca: null, categoria: "otros", kcal100g: null, proteinas100g: null, carbohidratos100g: null, grasas100g: null, fibra100g: null, azucares100g: null, sodioMg100g: null, porcion: null, faltan: ["kcal", "proteinas", "carbohidratos", "grasas"] };
    mock.invocacion = { data: { estado: "incompleto", borrador }, error: null };
    expect(await buscarPorCodigo("norte", CODIGO)).toEqual({ ok: true, dato: { tipo: "borrador", motivo: "incompleto", borrador } });
  });

  it("no encontrado vuelve como borrador vacío con solo el código", async () => {
    mock.invocacion = { data: { estado: "no_encontrado" }, error: null };
    const r = await buscarPorCodigo("norte", CODIGO);
    expect(r).toMatchObject({ ok: true, dato: { tipo: "borrador", motivo: "no_encontrado", borrador: { codigo: CODIGO, nombre: null, faltan: [] } } });
  });

  it("Open Food Facts caído o lento", async () => {
    mock.invocacion = { data: { estado: "no_disponible" }, error: null };
    expect(await buscarPorCodigo("norte", CODIGO)).toEqual({ ok: true, dato: { tipo: "no_disponible" } });
  });

  it("el tope de consultas se explica y los demás errores son genéricos", async () => {
    mock.invocacion = { data: null, error: errorDeFuncion("DEMASIADAS_CONSULTAS") };
    expect(await buscarPorCodigo("norte", CODIGO)).toMatchObject({ ok: false, codigo: "DEMASIADAS_CONSULTAS" });
    mock.invocacion = { data: null, error: errorDeFuncion("SIN_PERMISO") };
    expect(await buscarPorCodigo("norte", CODIGO)).toMatchObject({ ok: false, codigo: "SIN_PERMISO" });
    mock.invocacion = { data: null, error: new Error("corte") };
    expect(await buscarPorCodigo("norte", CODIGO)).toMatchObject({ ok: false, codigo: "ERROR" });
    mock.invocacion = { data: { cualquier: "cosa" }, error: null };
    expect(await buscarPorCodigo("norte", CODIGO)).toMatchObject({ ok: false, codigo: "ERROR" });
  });

  it("un fallo de la base es un error", async () => {
    mock.rpc = { data: null, error: { message: "SIN_PERMISO" } };
    expect(await buscarPorCodigo("norte", CODIGO)).toMatchObject({ ok: false, codigo: "SIN_PERMISO" });
    mock.rpc = { data: null, error: { message: "boom" } };
    expect(await buscarPorCodigo("norte", CODIGO)).toMatchObject({ ok: false, codigo: "ERROR" });
  });
});

describe("Requirement: Crear alimento precargado con el código", () => {
  const borrador = {
    codigo: CODIGO,
    nombre: "Crema",
    marca: "Marca",
    categoria: "otros",
    kcal100g: 340,
    proteinas100g: null,
    carbohidratos100g: 0,
    grasas100g: 36,
    fibra100g: null,
    azucares100g: null,
    sodioMg100g: 41.3,
    porcion: { nombre: "porción", gramos: 15 },
    faltan: ["proteinas"],
  };

  it("pasa los valores cada 100 g a los de la porción y deja vacío lo que falta", () => {
    expect(borradorACampos(borrador as never)).toMatchObject({
      nombre: "Crema",
      marca: "Marca",
      porcionNombre: "porción",
      porcionGramos: "15",
      kcal: "51",
      proteinas: "",
      carbohidratos: "0",
      grasas: "5,4",
      sodio: "6,2",
    });
  });

  it("sin porción usa 100 g y sin nombre deja el nombre vacío", () => {
    const campos = borradorACampos({ ...borrador, nombre: null, porcion: null } as never);
    expect(campos).toMatchObject({ nombre: "", porcionNombre: "100 g", porcionGramos: "100", kcal: "340" });
  });

  it("el borrador viaja como texto en la ruta y se lee validado", () => {
    expect(leerBorrador(textoBorrador(borrador as never))).toEqual(borrador);
    expect(leerBorrador("no es json")).toBeNull();
    expect(leerBorrador(JSON.stringify({ codigo: "123" }))).toBeNull();
    expect(leerBorrador(undefined)).toBeNull();
  });
});
