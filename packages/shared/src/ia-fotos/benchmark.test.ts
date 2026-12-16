import { describe, expect, it } from "vitest";
import { ErrorVision, type PedidoVision, type ProveedorVision } from "./analisis";
import {
  type Medicion,
  type MetricasModelo,
  elegirModelo,
  elegirPlatosNutrition5k,
  filaManifiestoCsv,
  informeMarkdown,
  leerManifiesto,
  leerPlatoNutrition5k,
  medirFoto,
  metricasModelo,
  percentil,
} from "./benchmark";
import { jpegDePrueba } from "./pruebas";

const ENCABEZADO = "archivo,origen,plato,ingredientes,kcal,proteinas,carbohidratos,grasas,sin_comida";

describe("manifiesto", () => {
  it("lee filas completas, platos propios sin pesar y fotos sin comida", () => {
    const { filas, errores } = leerManifiesto([
      ENCABEZADO,
      "n5k/dish_1.jpg,nutrition5k,dish_1,white rice:150;chicken:100,380.5,30.2,40,8,no",
      'propio/01.jpg,propio,"Milanesa de carne con puré de papas",,,,,,no',
      "propio/sin-comida-1.jpg,propio,Mesa vacía,,,,,,si",
      "",
    ].join("\n"));
    expect(errores).toEqual([]);
    expect(filas).toHaveLength(3);
    expect(filas[0]).toMatchObject({ archivo: "n5k/dish_1.jpg", origen: "nutrition5k", kcal: 380.5, sinComida: false });
    expect(filas[0]?.ingredientes).toEqual([{ nombre: "white rice", gramos: 150 }, { nombre: "chicken", gramos: 100 }]);
    expect(filas[1]).toMatchObject({ plato: "Milanesa de carne con puré de papas", kcal: null, ingredientes: [] });
    expect(filas[2]).toMatchObject({ sinComida: true, kcal: null });
  });

  it("informa las filas inválidas con su número de línea", () => {
    const { filas, errores } = leerManifiesto([ENCABEZADO, "a.jpg,otro,x,,,,,,no", "b.jpg,propio,y,,-5,,,,no"].join("\n"));
    expect(filas).toEqual([]);
    expect(errores.map((e) => e.linea)).toEqual([2, 3]);
  });

  it("rechaza un encabezado distinto", () => {
    expect(leerManifiesto("archivo,plato\nx,y").errores[0]?.linea).toBe(1);
  });

  it("escribe una fila que se vuelve a leer igual", () => {
    const fila = {
      archivo: "n5k/dish_9.jpg", origen: "nutrition5k" as const, plato: "dish_9, con coma",
      ingredientes: [{ nombre: "olive oil", gramos: 4.5 }], kcal: 120, proteinas: 1, carbohidratos: 2, grasas: 12, sinComida: false,
    };
    expect(leerManifiesto(`${ENCABEZADO}\n${filaManifiestoCsv(fila)}`).filas).toEqual([fila]);
  });
});

describe("Nutrition5k", () => {
  const linea = "dish_1561662216,300.79,193,12.38,28.21,18.63,ingr_1,soy sauce,3.39,1.8,0.02,0.16,0.27,ingr_2,white rice,8.49,11.04,0.02,2.37,0.22";

  it("lee un plato de la planilla de metadatos", () => {
    expect(leerPlatoNutrition5k(linea)).toEqual({
      dishId: "dish_1561662216", kcal: 300.79, masa: 193, grasas: 12.38, carbohidratos: 28.21, proteinas: 18.63,
      ingredientes: [{ nombre: "soy sauce", gramos: 3.39 }, { nombre: "white rice", gramos: 8.49 }],
    });
    expect(leerPlatoNutrition5k("dish_x,abc")).toBeNull();
  });

  it("elige platos variados de forma reproducible", () => {
    const platos = Array.from({ length: 100 }, (_, i) => ({
      dishId: `dish_${1000 + i}`, kcal: i % 10 === 0 ? 50 : 200 + i, masa: 300, grasas: 1, carbohidratos: 1, proteinas: 1,
      ingredientes: i % 7 === 0 ? [{ nombre: "a", gramos: 1 }] : [{ nombre: "a", gramos: 1 }, { nombre: "b", gramos: 2 }],
    }));
    const elegidos = elegirPlatosNutrition5k(platos, 20);
    expect(elegidos).toHaveLength(20);
    expect(new Set(elegidos.map((p) => p.dishId)).size).toBe(20);
    // Sin platos de menos de 150 kcal ni de un solo ingrediente.
    expect(elegidos.every((p) => p.kcal >= 150 && p.ingredientes.length >= 2)).toBe(true);
    expect(elegirPlatosNutrition5k([...platos].reverse(), 20)).toEqual(elegidos);
  });
});

describe("medirFoto", () => {
  const JSON_OK = JSON.stringify({
    hay_comida: true,
    alimentos: [
      { nombre: "arroz", gramos: 150, kcal: 200, proteinas: 4, carbohidratos: 44, grasas: 0.5, confianza: 0.9 },
      { nombre: "pollo", gramos: 100, kcal: 165, proteinas: 31, carbohidratos: 0, grasas: 3.6, confianza: 0.8 },
    ],
    ocultos_probables: [],
  });
  const reloj = () => {
    let t = 0;
    return () => (t += 1500);
  };
  const proveedor = (textos: string[]): ProveedorVision & { pedidos: PedidoVision[] } => {
    const pedidos: PedidoVision[] = [];
    return {
      nombre: "anthropic", modelo: "claude-haiku-5-5", pedidos,
      pedir: async (p) => {
        pedidos.push(p);
        const texto = textos.shift();
        if (texto === undefined) throw new ErrorVision("SERVIDOR", true);
        return { texto, tokensEntrada: 1000, tokensSalida: 200 };
      },
    };
  };

  it("suma las kcal y proteínas de los alimentos y mide latencia, tokens y costo", async () => {
    const m = await medirFoto(proveedor([JSON_OK]), jpegDePrueba(640, 480), reloj());
    expect(m).toMatchObject({
      modelo: "anthropic/claude-haiku-5-5", jsonPrimerPedido: true, jsonValido: true, hayComida: true,
      kcal: 365, proteinas: 35, latenciaMs: 1500, tokensEntrada: 1000, tokensSalida: 200, error: null,
    });
    expect(m.costoUsd).toBeCloseTo((1000 * 0.1 + 200 * 0.5) / 1e6, 10);
  });

  it("cuenta el JSON corregido en el segundo pedido", async () => {
    const p = proveedor(["no es json", JSON_OK]);
    const m = await medirFoto(p, jpegDePrueba(640, 480), reloj());
    expect(m).toMatchObject({ jsonPrimerPedido: false, jsonValido: true, tokensEntrada: 2000 });
    expect(p.pedidos[1]?.correccion).toBeTruthy();
  });

  it("registra el error del proveedor sin cortar el benchmark", async () => {
    const m = await medirFoto(proveedor([]), jpegDePrueba(640, 480), reloj());
    expect(m).toMatchObject({ jsonValido: false, kcal: null, error: "SERVIDOR" });
  });

  it("rechaza una imagen que la app no mandaría", async () => {
    const m = await medirFoto(proveedor([JSON_OK]), jpegDePrueba(2000, 1500), reloj());
    expect(m.error).toBe("IMAGEN_INVALIDA");
  });
});

describe("métricas", () => {
  it("percentil por rango más cercano", () => {
    expect(percentil([5, 1, 4, 2, 3], 50)).toBe(3);
    expect(percentil([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
    expect(percentil([], 50)).toBeNull();
  });

  const fila = (archivo: string, origen: "nutrition5k" | "propio", kcal: number | null, sinComida = false) => ({
    archivo, origen, plato: archivo, ingredientes: [], kcal, proteinas: kcal === null ? null : 20, carbohidratos: null, grasas: null, sinComida,
  });
  const medicion = (archivo: string, kcal: number | null, extra: Partial<Medicion> = {}): Medicion => ({
    archivo, modelo: "google/gemini-3.6-flash", jsonPrimerPedido: true, jsonValido: kcal !== null, hayComida: kcal !== null && kcal > 0,
    kcal, proteinas: kcal === null ? null : 25, latenciaMs: 2000, tokensEntrada: 1000, tokensSalida: 300, costoUsd: 0.004, error: null, ...extra,
  });
  const filas = [fila("a", "nutrition5k", 400), fila("b", "nutrition5k", 500), fila("c", "propio", 800), fila("d", "propio", null, true)];

  it("calcula el error de kcal por origen y deja afuera las fotos sin comida", () => {
    const m = metricasModelo("google/gemini-3.6-flash", filas, [
      medicion("a", 440), medicion("b", 400), medicion("c", 600), medicion("d", 0, { hayComida: false }),
    ]);
    expect(m.total.fotos).toBe(4);
    expect(m.nutrition5k.errorKcalMedio).toBeCloseTo(15, 6); // 10 % y 20 %
    expect(m.propio.errorKcalMedio).toBeCloseTo(25, 6);
    expect(m.total.errorKcalMedio).toBeCloseTo((10 + 20 + 25) / 3, 6);
    expect(m.total.errorProteinasMedio).toBeCloseTo(25, 6);
    expect(m.total.sinComidaDetectadas).toBe("1/1");
    expect(m.total.jsonValidoPct).toBe(100);
    expect(m.total.costoMedioUsd).toBeCloseTo(0.004, 9);
  });

  it("un JSON inválido cuenta en el porcentaje y no en el error de kcal", () => {
    const m = metricasModelo("x/y", filas.slice(0, 2), [medicion("a", 440), medicion("b", null, { jsonPrimerPedido: false })]);
    expect(m.total.jsonValidoPct).toBe(50);
    expect(m.total.jsonPrimerPedidoPct).toBe(50);
    expect(m.total.errorKcalMedio).toBeCloseTo(10, 6);
  });

  const metricas = (modelo: string, error: number, json: number, costo: number, p95: number, propio = error): MetricasModelo => {
    const o = { fotos: 10, errorKcalMedio: error, errorKcalP90: error, errorProteinasMedio: error, jsonPrimerPedidoPct: json,
      jsonValidoPct: json, latenciaP50Ms: p95, latenciaP95Ms: p95, costoMedioUsd: costo, tokensEntradaMedio: 1, tokensSalidaMedio: 1, sinComidaDetectadas: "2/2" };
    return { modelo, total: o, nutrition5k: o, propio: { ...o, errorKcalMedio: propio } };
  };

  it("elige el más barato que cumple; a igual costo, el más rápido", () => {
    const eleccion = elegirModelo([
      metricas("caro", 10, 100, 0.01, 3000),
      metricas("impreciso", 25, 100, 0.001, 2000),
      metricas("json-flojo", 15, 95, 0.001, 2000),
      metricas("lento", 18, 99, 0.002, 5000),
      metricas("rapido", 18, 99, 0.002, 4000),
    ]);
    expect(eleccion).toMatchObject({ modelo: "rapido", sumarPlatosPropios: false });
  });

  it("avisa si los platos argentinos dan más de 1,5 veces el error de Nutrition5k", () => {
    expect(elegirModelo([metricas("m", 12, 100, 0.001, 1000, 19)])?.sumarPlatosPropios).toBe(true);
    expect(elegirModelo([metricas("m", 12, 100, 0.001, 1000, 18)])?.sumarPlatosPropios).toBe(false);
  });

  it("sin candidatos que cumplan no hay elección", () => {
    expect(elegirModelo([metricas("m", 30, 100, 0.001, 1000)])).toBeNull();
  });

  it("arma el informe con la tabla, la elección y la cita de Nutrition5k", () => {
    const texto = informeMarkdown("2026-12-20", [metricas("anthropic/claude-haiku-5-5", 12, 100, 0.0004, 3000)]);
    expect(texto).toContain("# Benchmark de visión — 2026-12-20");
    expect(texto).toContain("| anthropic/claude-haiku-5-5 |");
    expect(texto).toContain("Recomendación: `VISION_PROVIDER=anthropic` y `VISION_MODEL=claude-haiku-5-5`");
    expect(texto).toContain("CC BY 4.0");
    expect(texto).toContain("dentro de 1,5 veces");
    expect(texto).not.toContain("Resultado parcial");
  });

  it("sin platos argentinos medidos el informe dice que es parcial y no opina sobre ellos", () => {
    const sinPropios = (error: number): MetricasModelo => {
      const m = metricas("anthropic/claude-haiku-5-5", error, 100, 0.0004, 3000);
      return { ...m, propio: { ...m.propio, fotos: 0, errorKcalMedio: null } };
    };
    const texto = informeMarkdown("2026-12-16", [sinPropios(12)]);
    expect(texto).toContain("Resultado parcial");
    expect(texto).toContain("VISION_MODEL=claude-haiku-5-5");
    expect(texto).not.toContain("1,5 veces");
    expect(informeMarkdown("2026-12-16", [sinPropios(30)])).toContain("Resultado parcial");
  });
});
