import { describe, expect, it } from "vitest";
import {
  ErrorVision,
  analizarFoto,
  type CoincidenciaBase,
  type DependenciasAnalisis,
  type PedidoVision,
  type RespuestaVision,
} from "./analisis";
import { jpegDePrueba } from "./pruebas";

const AHORA = new Date("2026-12-14T12:00:00Z");
const MILANESA = {
  hay_comida: true,
  alimentos: [
    { nombre: "milanesa de carne", gramos: 180, kcal: 390, proteinas: 28, carbohidratos: 20, grasas: 21, confianza: 0.8 },
    { nombre: "puré de calabaza", gramos: 150, kcal: 60, proteinas: 1.5, carbohidratos: 12, grasas: 0.5, confianza: 0.6 },
  ],
  ocultos_probables: ["aceite_manteca"],
};
const BASE_MILANESA: CoincidenciaBase = {
  alimentoId: "c2800000-0000-4000-8000-000000000001",
  nombre: "Milanesa de carne",
  kcal: 230,
  proteinas: 17.3,
  carbohidratos: 10,
  grasas: 12.85,
};

type Paso = RespuestaVision | ErrorVision;

function respuesta(cuerpo: unknown, tokensEntrada = 1300, tokensSalida = 400): RespuestaVision {
  return { texto: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo), tokensEntrada, tokensSalida };
}

function dependencias(pasos: Paso[], opciones: Partial<DependenciasAnalisis> = {}) {
  const pedidos: PedidoVision[] = [];
  const nombresCruzados: string[][] = [];
  const deps: DependenciasAnalisis = {
    proveedor: {
      nombre: "anthropic",
      modelo: "claude-haiku-5-5",
      async pedir(pedido) {
        pedidos.push(pedido);
        const paso = pasos.shift();
        if (!paso) throw new Error("pedido de más");
        if (paso instanceof ErrorVision) throw paso;
        return paso;
      },
    },
    descargarFoto: async () => jpegDePrueba(1024, 768),
    cruzar: async (nombres) => {
      nombresCruzados.push(nombres);
      return nombres.map((n) => (n === "milanesa de carne" ? BASE_MILANESA : null));
    },
    ahora: () => AHORA,
    ...opciones,
  };
  return { deps, pedidos, nombresCruzados };
}

describe("analizarFoto: caso feliz", () => {
  it("devuelve ok con el cruce contra la base y las preguntas", async () => {
    const { deps, pedidos } = dependencias([respuesta(MILANESA)]);
    const r = await analizarFoto(0, deps);

    expect(r.estado).toBe("ok");
    expect(r.errorCodigo).toBeNull();
    expect(r.proximoIntentoEn).toBeNull();
    expect(r.modelo).toBe("anthropic/claude-haiku-5-5");
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]?.intento).toBe(1);
    expect(pedidos[0]?.imagenBase64.length).toBeGreaterThan(0);

    const [milanesa, pure] = r.respuesta?.alimentos ?? [];
    expect(milanesa).toMatchObject({
      nombre: "Milanesa de carne",
      nombre_detectado: "milanesa de carne",
      fuente: "base",
      alimento_id: BASE_MILANESA.alimentoId,
      kcal: 414,
      gramos: 180,
      modelo: { kcal: 390, proteinas: 28, carbohidratos: 20, grasas: 21 },
    });
    expect(pure).toMatchObject({ nombre: "puré de calabaza", fuente: "modelo", alimento_id: null, kcal: 60 });
    expect(r.respuesta?.preguntas.find((p) => p.destacada)?.clave).toBe("aceite_manteca");
    expect(r.respuesta?.preguntas).toHaveLength(3);
    expect(r.respuesta?.sin_alimentos).toBe(false);
  });

  it("suma tokens y calcula el costo con la tabla de precios", async () => {
    const { deps } = dependencias([respuesta(MILANESA, 1300, 500)]);
    const r = await analizarFoto(0, deps);
    expect(r.tokensEntrada).toBe(1300);
    expect(r.tokensSalida).toBe(500);
    expect(r.costoUsd).toBeCloseTo((1300 * 0.1 + 500 * 0.5) / 1_000_000, 9);
  });
});

describe("analizarFoto: JSON inválido (RN-IA-03)", () => {
  it("lo corrige con un segundo pedido y cuenta los tokens de los dos", async () => {
    const { deps, pedidos } = dependencias([respuesta("Es una milanesa", 1300, 100), respuesta(MILANESA, 1400, 400)]);
    const r = await analizarFoto(0, deps);

    expect(r.estado).toBe("ok");
    expect(pedidos).toHaveLength(2);
    expect(pedidos[1]?.correccion).toMatch(/JSON/);
    expect(pedidos[1]?.intento).toBe(1);
    expect(r.tokensEntrada).toBe(2700);
    expect(r.tokensSalida).toBe(500);
  });

  it("si falla dos veces termina en error JSON_INVALIDO, sin cola", async () => {
    const sinGramos = { ...MILANESA, alimentos: [{ nombre: "milanesa", kcal: 1, proteinas: 1, carbohidratos: 1, grasas: 1, confianza: 1 }] };
    const { deps, pedidos } = dependencias([respuesta(sinGramos), respuesta(sinGramos)]);
    const r = await analizarFoto(0, deps);

    expect(pedidos).toHaveLength(2);
    expect(r.estado).toBe("error");
    expect(r.errorCodigo).toBe("JSON_INVALIDO");
    expect(r.proximoIntentoEn).toBeNull();
    expect(r.respuesta).toBeNull();
  });
});

describe("analizarFoto: fallas del proveedor (RN-IA-09)", () => {
  it("un timeout en el 1.er intento pasa a reintentando al minuto", async () => {
    const { deps } = dependencias([new ErrorVision("TIMEOUT", true)]);
    const r = await analizarFoto(0, deps);
    expect(r.estado).toBe("reintentando");
    expect(r.errorCodigo).toBe("TIMEOUT");
    expect(r.proximoIntentoEn?.toISOString()).toBe("2026-12-14T12:01:00.000Z");
  });

  it("un error del servidor en el 2.º intento reintenta a los 5 minutos", async () => {
    const { deps, pedidos } = dependencias([new ErrorVision("SERVIDOR", true)]);
    const r = await analizarFoto(1, deps);
    expect(pedidos[0]?.intento).toBe(2);
    expect(r.estado).toBe("reintentando");
    expect(r.proximoIntentoEn?.toISOString()).toBe("2026-12-14T12:05:00.000Z");
  });

  it("si falla el 3.er intento termina en REINTENTOS_AGOTADOS", async () => {
    const { deps } = dependencias([new ErrorVision("LIMITE", true)]);
    const r = await analizarFoto(2, deps);
    expect(r.estado).toBe("error");
    expect(r.errorCodigo).toBe("REINTENTOS_AGOTADOS");
    expect(r.proximoIntentoEn).toBeNull();
  });

  it("un rechazo del proveedor (4xx) es final", async () => {
    const { deps } = dependencias([new ErrorVision("RECHAZO", false)]);
    const r = await analizarFoto(0, deps);
    expect(r.estado).toBe("error");
    expect(r.errorCodigo).toBe("PROVEEDOR_RECHAZO");
  });

  it("si el pedido de corrección falla por timeout, reintenta y conserva los tokens del primero", async () => {
    const { deps } = dependencias([respuesta("no es json", 1300, 50), new ErrorVision("TIMEOUT", true)]);
    const r = await analizarFoto(0, deps);
    expect(r.estado).toBe("reintentando");
    expect(r.tokensEntrada).toBe(1300);
    expect(r.tokensSalida).toBe(50);
  });

  it("un error inesperado del adaptador se trata como reintentable", async () => {
    const { deps } = dependencias([]);
    deps.proveedor.pedir = async () => {
      throw new TypeError("fetch failed");
    };
    const r = await analizarFoto(0, deps);
    expect(r.estado).toBe("reintentando");
    expect(r.errorCodigo).toBe("RED");
  });
});

describe("analizarFoto: foto sin comida (D6)", () => {
  it("termina ok con sin_alimentos y sin preguntas ni cruce", async () => {
    const { deps, nombresCruzados } = dependencias([respuesta({ hay_comida: false, alimentos: [], ocultos_probables: [] })]);
    const r = await analizarFoto(0, deps);
    expect(r.estado).toBe("ok");
    expect(r.respuesta).toEqual({ version: 1, sin_alimentos: true, alimentos: [], preguntas: [] });
    expect(nombresCruzados).toHaveLength(0);
  });

  it("hay_comida en true con lista vacía también es sin alimentos", async () => {
    const { deps } = dependencias([respuesta({ hay_comida: true, alimentos: [], ocultos_probables: [] })]);
    const r = await analizarFoto(0, deps);
    expect(r.respuesta?.sin_alimentos).toBe(true);
  });
});

describe("analizarFoto: imagen (RN-IA-02)", () => {
  it("una imagen de más de 1024 px termina en IMAGEN_INVALIDA sin llamar al modelo", async () => {
    const { deps, pedidos } = dependencias([], { descargarFoto: async () => jpegDePrueba(2048, 1536) });
    const r = await analizarFoto(0, deps);
    expect(pedidos).toHaveLength(0);
    expect(r.estado).toBe("error");
    expect(r.errorCodigo).toBe("IMAGEN_INVALIDA");
    expect(r.costoUsd).toBe(0);
  });

  it("un archivo que no es JPEG también", async () => {
    const { deps, pedidos } = dependencias([], { descargarFoto: async () => new Uint8Array([0x89, 0x50, 0x4e, 0x47]) });
    const r = await analizarFoto(0, deps);
    expect(pedidos).toHaveLength(0);
    expect(r.errorCodigo).toBe("IMAGEN_INVALIDA");
  });

  it("sin archivo termina en FOTO_NO_ENCONTRADA", async () => {
    const { deps } = dependencias([], { descargarFoto: async () => null });
    const r = await analizarFoto(0, deps);
    expect(r.estado).toBe("error");
    expect(r.errorCodigo).toBe("FOTO_NO_ENCONTRADA");
  });
});
