import { describe, expect, it } from "vitest";
import { armarInforme, enlaceLeidoSchema, estadoDeEnlace, pedidoEnlaceSchema, urlDeEnlace, type EnlaceAbierto } from "./enlaces";

const pedido = { desde: "2026-11-16", hasta: "2026-12-14", secciones: ["comidas"], dias: 7 };

describe("pedidoEnlaceSchema", () => {
  const vale = (cambios: object) => pedidoEnlaceSchema("2026-12-14").safeParse({ ...pedido, ...cambios }).success;
  it("acepta un pedido dentro de las reglas", () => expect(vale({})).toBe(true));
  it.each([
    ["sin secciones", { secciones: [] }],
    ["fotos sin comidas", { secciones: ["fotos"] }],
    ["vencimiento que no es 7, 15 o 30", { dias: 10 }],
    ["rango invertido", { desde: "2026-12-14", hasta: "2026-12-01" }],
    ["termina en el futuro", { hasta: "2026-12-15" }],
    ["más de 366 días", { desde: "2025-12-12" }],
    ["fecha que no existe", { desde: "2026-02-30" }],
  ])("rechaza %s", (_, cambios) => expect(vale(cambios)).toBe(false));
});

describe("estadoDeEnlace", () => {
  const ahora = new Date("2026-12-14T12:00:00Z");
  it("revocado gana sobre vencido", () =>
    expect(estadoDeEnlace({ venceEn: "2026-12-01T00:00:00Z", revocadoEn: "2026-11-30T00:00:00Z" }, ahora)).toBe("revocado"));
  it("vencido en el instante del vencimiento", () =>
    expect(estadoDeEnlace({ venceEn: "2026-12-14T12:00:00Z", revocadoEn: null }, ahora)).toBe("vencido"));
  it("vigente", () => expect(estadoDeEnlace({ venceEn: "2026-12-21T00:00:00Z", revocadoEn: null }, ahora)).toBe("vigente"));
});

it("arma la dirección sin barras repetidas", () =>
  expect(urlDeEnlace("https://app.ejemplo.test/", "abc")).toBe("https://app.ejemplo.test/compartido/abc"));

const item = (nombre: string, kcal: number, proteinasG: number) => ({ nombre, gramos: 100, kcal, proteinasG, carbohidratosG: 10, grasasG: 5 });
const base: EnlaceAbierto = {
  resultado: "OK",
  gimnasioId: "b0000000-0000-4000-8000-000000000001",
  cadena: "Cadena Norte",
  nombre: "Ana Ejemplo",
  desde: "2026-12-01",
  hasta: "2026-12-14",
  venceEn: "2026-12-21T00:00:00+00:00",
  secciones: ["comidas", "fotos", "peso", "entrenamientos"],
};

describe("armarInforme", () => {
  const informe = armarInforme({
    ...base,
    comidas: [
      { fecha: "2026-12-14", momento: "cena", momentoNombre: null, items: [item("Sopa", 200, 8)] },
      { fecha: "2026-12-14", momento: "desayuno", momentoNombre: null, items: [item("Tostadas", 300, 9)] },
      { fecha: "2026-12-13", momento: "almuerzo", momentoNombre: null, items: [item("Milanesa", 700, 41)] },
      { fecha: "2026-12-12", momento: "almuerzo", momentoNombre: null, items: [] },
    ],
    agua: [{ fecha: "2026-12-10", ml: 750 }],
    metas: [
      { vigenteDesde: "2026-11-01", tipoDia: "entreno", kcal: 2200, proteinasG: 140, carbohidratosG: 220, grasasG: 70, aguaMl: null },
      { vigenteDesde: "2026-11-01", tipoDia: "descanso", kcal: 2000, proteinasG: 130, carbohidratosG: 200, grasasG: 60, aguaMl: 1750 },
    ],
    diasConEntreno: ["2026-12-14"],
    fotos: [{ fecha: "2026-12-14", momento: "cena", ruta: "a/b/c.jpg" }],
    peso: [{ fecha: "2026-12-01", kg: 68.4 }],
    entrenamientos: [
      {
        fecha: "2026-12-14",
        titulo: "Piernas",
        duracionS: 3480,
        volumenKg: 6420,
        ejercicios: [
          {
            nombre: "Sentadilla",
            tipo: "peso_reps",
            series: [
              { tipoSerie: "normal", pesoKg: 70, reps: 8, duracionS: null, distanciaM: null },
              { tipoSerie: "normal", pesoKg: 80, reps: 8, duracionS: null, distanciaM: null },
            ],
          },
        ],
      },
    ],
  });

  it("agrupa por día, del más reciente al más viejo, con totales y momentos en orden", () => {
    expect(informe.dias.map((d) => d.fecha)).toEqual(["2026-12-14", "2026-12-13", "2026-12-10"]);
    expect(informe.dias[0]!.total).toMatchObject({ kcal: 500, proteinasG: 17 });
    expect(informe.dias[0]!.comidas.map((c) => c.momento)).toEqual(["desayuno", "cena"]);
  });
  it("elige la meta según si ese día hubo entrenamiento", () => {
    expect(informe.dias[0]!.meta?.kcal).toBe(2200);
    expect(informe.dias[1]!.meta?.kcal).toBe(2000);
  });
  it("suma el agua y las fotos de cada día", () => {
    expect(informe.dias[2]).toMatchObject({ aguaMl: 750, comidas: [] });
    expect(informe.dias[0]!.fotos).toEqual(["a/b/c.jpg"]);
  });
  it("promedia solo los días con comidas y cuenta los del rango", () =>
    expect(informe.promedio).toEqual({ kcal: 600, proteinasG: 29, diasConRegistro: 2, diasDelRango: 14 }));
  it("muestra las series y la mejor de cada ejercicio", () => {
    const sentadilla = informe.entrenamientos[0]!.ejercicios[0]!;
    expect(sentadilla.series).toBe(2);
    expect(sentadilla.mejor).toMatchObject({ pesoKg: 80, reps: 8 });
  });
  it("sin nutrición no inventa promedio", () => {
    const vacio = armarInforme({ ...base, secciones: ["peso"], peso: [] });
    expect(vacio).toMatchObject({ dias: [], promedio: null, peso: [], entrenamientos: [], sinDatos: true });
  });
});

describe("enlaceLeidoSchema", () => {
  it("acepta los tres resultados", () => {
    expect(enlaceLeidoSchema.parse({ resultado: "NO_DISPONIBLE" }).resultado).toBe("NO_DISPONIBLE");
    expect(enlaceLeidoSchema.parse({ resultado: "DEMASIADOS_INTENTOS" }).resultado).toBe("DEMASIADOS_INTENTOS");
    expect(enlaceLeidoSchema.parse(base).resultado).toBe("OK");
  });
  it("descarta campos que no están en el contrato", () =>
    expect(enlaceLeidoSchema.parse({ ...base, email: "x@ejemplo.test" })).not.toHaveProperty("email"));
});
