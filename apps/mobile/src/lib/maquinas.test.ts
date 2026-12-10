const mockRpc = jest.fn();
jest.mock("./supabase", () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    storage: { from: () => ({ getPublicUrl: (ruta: string) => ({ data: { publicUrl: `https://ejemplo.test/maquinas/${ruta}` } }) }) },
  },
}));

// eslint-disable-next-line import/first -- el doble de supabase va antes del import.
import {
  codigoDeErrorEscaneo,
  codigoDeMaquinaDesdeQr,
  ErrorDeEscaneo,
  escanearMaquina,
  normalizarCodigoMaquina,
  textoUltimaVez,
  type UltimoRegistro,
} from "./maquinas";

beforeEach(() => jest.clearAllMocks());

describe("código de una máquina (spec escaneo-de-maquinas: Escanear el QR)", () => {
  it("normaliza mayúsculas, espacios y guiones", () => {
    expect(normalizarCodigoMaquina(" k7p2-qx9m hT4w ")).toBe("K7P2QX9MHT4W");
  });

  it("rechaza largos distintos de 12 y letras ambiguas", () => {
    expect(normalizarCodigoMaquina("K7P2QX9MHT4")).toBeNull();
    expect(normalizarCodigoMaquina("K7P2QX9MHT4O")).toBeNull(); // O
    expect(normalizarCodigoMaquina("K7P2QX9MHT41")).toBeNull(); // 1
  });

  it("lee la URL del QR o el código solo", () => {
    expect(codigoDeMaquinaDesdeQr("https://panel.ejemplo.test/m/K7P2QX9MHT4W")).toBe("K7P2QX9MHT4W");
    expect(codigoDeMaquinaDesdeQr("https://panel.ejemplo.test/m/K7P2QX9MHT4W?origen=qr")).toBe("K7P2QX9MHT4W");
    expect(codigoDeMaquinaDesdeQr("K7P2QX9MHT4W")).toBe("K7P2QX9MHT4W");
  });

  it("un QR de invitación no es una máquina", () => {
    expect(codigoDeMaquinaDesdeQr("https://panel.ejemplo.test/invitacion/CNTRA226")).toBeNull();
  });
});

describe("escanearMaquina", () => {
  const respuesta = {
    maquina: { id: "m1", nombre: "Banco plano 1", ubicacion: "Planta baja, al fondo", foto_path: null },
    sede: { id: "s1", nombre: "Centro" },
    ejercicios: [{ id: "e1", nombre: "Press de banca", tipo: "peso_reps", equipamiento: "barra", musculo: "pecho", ultimo: null }],
  };

  it("manda el código limpio y valida la respuesta", async () => {
    mockRpc.mockResolvedValue({ data: respuesta, error: null });
    const r = await escanearMaquina("k7p2 qx9m ht4w");
    expect(mockRpc).toHaveBeenCalledWith("escanear_maquina", { p_codigo: "K7P2QX9MHT4W" });
    expect(r.sede.nombre).toBe("Centro");
  });

  it("los errores de la base y la falta de red llegan con su código", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "MAQUINA_INEXISTENTE" } });
    await expect(escanearMaquina("K7P2QX9MHT4W")).rejects.toEqual(new ErrorDeEscaneo("MAQUINA_INEXISTENTE"));
    mockRpc.mockResolvedValue({ data: null, error: { message: "MODULO_NO_HABILITADO" } });
    await expect(escanearMaquina("K7P2QX9MHT4W")).rejects.toMatchObject({ codigo: "MODULO_NO_HABILITADO" });
    mockRpc.mockRejectedValue(new TypeError("Network request failed"));
    await expect(escanearMaquina("K7P2QX9MHT4W")).rejects.toMatchObject({ codigo: "SIN_CONEXION" });
  });

  it("un código mal formado no llega a la base", async () => {
    await expect(escanearMaquina("ABC")).rejects.toMatchObject({ codigo: "MAQUINA_INEXISTENTE" });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("una respuesta con otra forma es DESCONOCIDO", async () => {
    mockRpc.mockResolvedValue({ data: { otra: 1 }, error: null });
    await expect(escanearMaquina("K7P2QX9MHT4W")).rejects.toMatchObject({ codigo: "DESCONOCIDO" });
    expect(codigoDeErrorEscaneo("raro")).toBe("DESCONOCIDO");
  });
});

describe("textoUltimaVez (spec escaneo-de-maquinas: Ejercicios y último registro)", () => {
  const ultimo: UltimoRegistro = {
    fecha: "2026-12-08T21:00:00Z",
    series: [
      { tipo_serie: "normal", peso_kg: 80, reps: 8, duracion_s: null, distancia_m: null },
      { tipo_serie: "normal", peso_kg: 80, reps: 7, duracion_s: null, distancia_m: null },
    ],
  };

  it("fecha corta y las series como en Anterior", () => {
    expect(textoUltimaVez(ultimo, "peso_reps", "kg")).toBe("Última vez: 8 dic · 80 kg × 8, 80 kg × 7");
  });

  it("en libras convierte solo para mostrar", () => {
    expect(textoUltimaVez(ultimo, "peso_reps", "lb")).toMatch(/^Última vez: 8 dic · 176(,4)? lb × 8/);
  });

  it("sin registro", () => {
    expect(textoUltimaVez(null, "peso_reps", "kg")).toBe("Todavía no lo registraste");
    expect(textoUltimaVez({ fecha: ultimo.fecha, series: null }, "peso_reps", "kg")).toBe("Todavía no lo registraste");
  });
});
