import { describe, expect, it } from "vitest";
import {
  MAX_FOTOS_POR_FECHA,
  MAX_ZONAS_ACTIVAS,
  MEDIDAS_FIJAS,
  RANGOS_MEDIDA,
  ZONAS_SUGERIDAS,
  agruparFotosPorFecha,
  armarValoresMedicion,
  desdeDelPeriodo,
  fechasComparables,
  medicionSchema,
  nombreZonaNormalizado,
  parParaComparar,
  puntosDeMedida,
  resumenDePeso,
  rutaFotoProgreso,
  validarValorDeMedida,
  variacionDelPeriodo,
  type FotoProgreso,
  type MedicionCorporal,
} from "./cuerpo";

const U = "a0000000-0000-4000-8000-000000000001";
const G = "b0000000-0000-4000-8000-000000000001";
const F = "c3400000-0000-4000-8000-000000000001";
const ZONA = "c3400000-0000-4000-8000-0000000000a1";

const medicion = (fecha: string, extra: Partial<MedicionCorporal> = {}): MedicionCorporal => ({
  id: `m-${fecha}`,
  fecha,
  peso_kg: null,
  grasa_pct: null,
  cintura_cm: null,
  cadera_cm: null,
  brazo_cm: null,
  pierna_cm: null,
  nota: null,
  ...extra,
});

describe("rangos (spec medidas-corporales: rangos y fecha válidos)", () => {
  it("coinciden con los de la base", () => {
    expect(RANGOS_MEDIDA.peso_kg).toEqual({ min: 20, max: 400 });
    expect(RANGOS_MEDIDA.grasa_pct).toEqual({ min: 2, max: 75 });
    expect(RANGOS_MEDIDA.perimetro_cm).toEqual({ min: 10, max: 300 });
    expect(RANGOS_MEDIDA.pliegue_mm).toEqual({ min: 1, max: 80 });
    expect(MAX_ZONAS_ACTIVAS).toBe(30);
    expect(MAX_FOTOS_POR_FECHA).toBe(3);
  });

  it("valida los bordes de cada medida", () => {
    expect(validarValorDeMedida("peso_kg", 20)).toBe(true);
    expect(validarValorDeMedida("peso_kg", 19.9)).toBe(false);
    expect(validarValorDeMedida("peso_kg", 400)).toBe(true);
    expect(validarValorDeMedida("peso_kg", 400.1)).toBe(false);
    expect(validarValorDeMedida("grasa_pct", 1.9)).toBe(false);
    expect(validarValorDeMedida("grasa_pct", 75)).toBe(true);
    expect(validarValorDeMedida("cintura_cm", 9.9)).toBe(false);
    expect(validarValorDeMedida("pierna_cm", 300)).toBe(true);
    expect(validarValorDeMedida("pliegue", 80)).toBe(true);
    expect(validarValorDeMedida("pliegue", 150)).toBe(false);
    expect(validarValorDeMedida("perimetro", 8)).toBe(false);
    expect(validarValorDeMedida("peso_kg", Number.NaN)).toBe(false);
  });

  it("las medidas fijas son las de la KB", () => {
    expect(MEDIDAS_FIJAS).toEqual(["peso_kg", "grasa_pct", "cintura_cm", "cadera_cm", "brazo_cm", "pierna_cm"]);
  });
});

describe("medicionSchema (spec medidas-corporales: medición por fecha)", () => {
  it("acepta una medición parcial", () => {
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", peso_kg: 64.5, cintura_cm: 72 }).success).toBe(true);
  });

  it("rechaza una medición vacía, aunque tenga solo nulos o zonas vacías", () => {
    expect(medicionSchema.safeParse({ fecha: "2026-12-15" }).success).toBe(false);
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", peso_kg: null, zonas: {} }).success).toBe(false);
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", zonas: { [ZONA]: null } }).success).toBe(false);
  });

  it("acepta una medición que solo tiene el valor de una zona", () => {
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", zonas: { [ZONA]: 14.5 } }).success).toBe(true);
  });

  it("rechaza valores fuera de rango, fechas mal escritas y medidas desconocidas", () => {
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", peso_kg: 19 }).success).toBe(false);
    expect(medicionSchema.safeParse({ fecha: "15/12/2026", peso_kg: 70 }).success).toBe(false);
    expect(medicionSchema.safeParse({ fecha: "1999-12-31", peso_kg: 70 }).success).toBe(false);
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", altura_cm: 170 }).success).toBe(false);
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", zonas: { "no-es-uuid": 10 } }).success).toBe(false);
  });

  it("rechaza una nota de más de 280 caracteres", () => {
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", peso_kg: 70, nota: "x".repeat(281) }).success).toBe(false);
    expect(medicionSchema.safeParse({ fecha: "2026-12-15", peso_kg: 70, nota: "x".repeat(280) }).success).toBe(true);
  });
});

describe("armarValoresMedicion (lo que se manda a la RPC guardar_medida)", () => {
  it("arma el jsonb sin fecha ni nota y deja los vacíos en null", () => {
    const entrada = { fecha: "2026-12-15", peso_kg: 64.5, grasa_pct: null, zonas: { [ZONA]: 14.5 }, nota: "ok" };
    expect(armarValoresMedicion(medicionSchema.parse(entrada))).toEqual({
      peso_kg: 64.5,
      grasa_pct: null,
      cintura_cm: null,
      cadera_cm: null,
      brazo_cm: null,
      pierna_cm: null,
      zonas: { [ZONA]: 14.5 },
    });
  });
});

describe("zonas (spec medidas-corporales: zonas personalizadas)", () => {
  it("normaliza el nombre igual que la base: sin acentos, minúsculas y espacios simples", () => {
    expect(nombreZonaNormalizado("  Abdómen ")).toBe("abdomen");
    expect(nombreZonaNormalizado("Pliegue   TRICIPITAL")).toBe("pliegue tricipital");
    expect(nombreZonaNormalizado("ÑANDÚ")).toBe("nandu");
  });

  it("sugiere pliegues y perímetros comunes, sin repetir", () => {
    expect(ZONAS_SUGERIDAS.pliegue).toEqual(
      expect.arrayContaining(["Tricipital", "Bicipital", "Subescapular", "Suprailíaco", "Abdominal", "Muslo", "Pantorrilla"]),
    );
    expect(ZONAS_SUGERIDAS.perimetro).toEqual(expect.arrayContaining(["Pecho", "Cuello", "Antebrazo", "Pantorrilla"]));
    for (const lista of Object.values(ZONAS_SUGERIDAS)) {
      expect(new Set(lista.map(nombreZonaNormalizado)).size).toBe(lista.length);
    }
  });
});

describe("evolución (spec medidas-corporales: evolución)", () => {
  const mediciones = [
    medicion("2026-09-20", { peso_kg: 82, cintura_cm: 80 }),
    medicion("2026-12-01", { peso_kg: 80 }),
    medicion("2026-12-15", { peso_kg: 79.2, cintura_cm: 78 }),
  ];

  it("arma los puntos de una medida fija en orden de fecha, saltando las fechas sin ese valor", () => {
    expect(puntosDeMedida({ mediciones: [...mediciones].reverse(), valoresDeZona: [] }, { fija: "cintura_cm" })).toEqual([
      { fecha: "2026-09-20", valor: 80 },
      { fecha: "2026-12-15", valor: 78 },
    ]);
  });

  it("arma los puntos de una zona propia", () => {
    const valoresDeZona = [
      { medida_id: "m-2026-12-15", zona_id: ZONA, valor: 14.5 },
      { medida_id: "m-2026-09-20", zona_id: ZONA, valor: 17 },
      { medida_id: "m-2026-12-01", zona_id: "otra-zona", valor: 5 },
    ];
    expect(puntosDeMedida({ mediciones, valoresDeZona }, { zona: ZONA })).toEqual([
      { fecha: "2026-09-20", valor: 17 },
      { fecha: "2026-12-15", valor: 14.5 },
    ]);
  });

  it("calcula el inicio de cada período contra la fecha de hoy", () => {
    expect(desdeDelPeriodo("3m", "2026-12-15")).toBe("2026-09-15");
    expect(desdeDelPeriodo("6m", "2026-12-15")).toBe("2026-06-15");
    expect(desdeDelPeriodo("1a", "2026-12-15")).toBe("2025-12-15");
    expect(desdeDelPeriodo("todo", "2026-12-15")).toBeNull();
    expect(desdeDelPeriodo("6m", "2026-08-31")).toBe("2026-02-28");
  });

  it("la variación del período es el último valor menos el primero, a un decimal", () => {
    const puntos = puntosDeMedida({ mediciones, valoresDeZona: [] }, { fija: "peso_kg" });
    expect(variacionDelPeriodo(puntos, "3m", "2026-12-15")).toBe(-2.8);
    expect(variacionDelPeriodo(puntos, "todo", "2026-12-15")).toBe(-2.8);
  });

  it("recorta por período: solo cuentan los puntos desde la fecha de inicio", () => {
    const puntos = puntosDeMedida({ mediciones, valoresDeZona: [] }, { fija: "peso_kg" });
    expect(variacionDelPeriodo(puntos, "3m", "2027-02-01")).toBe(-0.8);
  });

  it("sin dos puntos en el período no hay variación", () => {
    expect(variacionDelPeriodo([{ fecha: "2026-12-15", valor: 79 }], "todo", "2026-12-15")).toBeNull();
    expect(variacionDelPeriodo([], "todo", "2026-12-15")).toBeNull();
  });
});

describe("tarjeta Cuerpo (spec progreso-y-estadisticas: tarjeta Cuerpo)", () => {
  it("muestra el último peso, su fecha y la variación contra el peso anterior", () => {
    const resumen = resumenDePeso([
      medicion("2026-12-01", { peso_kg: 80 }),
      medicion("2026-12-10", { cintura_cm: 70 }),
      medicion("2026-12-15", { peso_kg: 79.2 }),
    ]);
    expect(resumen).toEqual({ fecha: "2026-12-15", pesoKg: 79.2, variacionKg: -0.8 });
  });

  it("con un solo peso no hay variación", () => {
    expect(resumenDePeso([medicion("2026-12-15", { peso_kg: 79.2 })])).toEqual({ fecha: "2026-12-15", pesoKg: 79.2, variacionKg: null });
  });

  it("sin pesos cargados no hay resumen", () => {
    expect(resumenDePeso([])).toBeNull();
    expect(resumenDePeso([medicion("2026-12-15", { cintura_cm: 70 })])).toBeNull();
  });
});

describe("fotos de progreso", () => {
  it("arma la ruta del bucket como la base: <persona>/<cadena>/<foto>.jpg", () => {
    expect(rutaFotoProgreso(U, G, F)).toBe(`${U}/${G}/${F}.jpg`);
    expect(() => rutaFotoProgreso("no", G, F)).toThrow();
  });

  const foto = (id: string, fecha: string, pose: FotoProgreso["pose"], confirmada = true): FotoProgreso => ({
    id,
    fecha,
    pose,
    storage_path: `${U}/${G}/${id}.jpg`,
    confirmada_en: confirmada ? "2026-12-15T10:00:00Z" : null,
  });

  const fotos = [
    foto("f1", "2026-09-01", "frente"),
    foto("f2", "2026-09-01", "perfil"),
    foto("f3", "2026-12-15", "frente"),
    foto("f4", "2026-12-15", "espalda"),
    foto("f5", "2026-12-14", "frente", false),
  ];

  it("agrupa por fecha, de la más reciente a la más vieja, y no cuenta las sin confirmar", () => {
    const grupos = agruparFotosPorFecha(fotos);
    expect(grupos.map((g) => g.fecha)).toEqual(["2026-12-15", "2026-09-01"]);
    expect(grupos[0]?.fotos.map((f) => f.id)).toEqual(["f3", "f4"]);
  });

  it("ordena las poses de cada fecha: frente, perfil, espalda y sin pose", () => {
    const grupos = agruparFotosPorFecha([foto("a", "2026-12-15", null), foto("b", "2026-12-15", "espalda"), foto("c", "2026-12-15", "frente")]);
    expect(grupos[0]?.fotos.map((f) => f.id)).toEqual(["c", "b", "a"]);
  });

  it("ofrece para comparar las fechas con fotos y las poses que comparten", () => {
    expect(fechasComparables(fotos)).toEqual(["2026-12-15", "2026-09-01"]);
    expect(parParaComparar(fotos, "2026-09-01", "2026-12-15", "frente")).toEqual({ antes: fotos[0], despues: fotos[2], pose: "frente" });
  });

  it("si la pose no está en las dos fechas, usa la primera foto de cada una", () => {
    expect(parParaComparar(fotos, "2026-09-01", "2026-12-15", "perfil")).toEqual({ antes: fotos[0], despues: fotos[2], pose: null });
  });

  it("sin fotos en una de las fechas no hay par", () => {
    expect(parParaComparar(fotos, "2026-09-01", "2026-01-01", "frente")).toBeNull();
  });
});
