import { describe, expect, it } from "vitest";
import {
  armarContenidoInforme,
  datosInformeSchema,
  nombreArchivoInforme,
  pedidoFuncionInformeSchema,
  pedidoInformeSchema,
  type DatosInforme,
} from "./informe";
import { duracionDeInforme, fechaLarga, numeroDeInforme, serieDeInforme, textosInforme } from "./informe.es-AR";

const pedido = { desde: "2026-11-18", hasta: "2026-12-15", secciones: ["comidas"] };

describe("pedidoInformeSchema", () => {
  const vale = (cambios: object) => pedidoInformeSchema("2026-12-15").safeParse({ ...pedido, ...cambios }).success;
  it("acepta un pedido dentro de las reglas", () => expect(vale({})).toBe(true));
  it("acepta 92 días exactos", () => expect(vale({ desde: "2026-09-15" })).toBe(true));
  it.each([
    ["93 días", { desde: "2026-09-14" }],
    ["sin secciones", { secciones: [] }],
    ["fotos sin comidas", { secciones: ["fotos"] }],
    ["rango invertido", { desde: "2026-12-15", hasta: "2026-12-01" }],
    ["termina en el futuro", { hasta: "2026-12-16" }],
  ])("rechaza %s", (_, cambios) => expect(vale(cambios)).toBe(false));
});

it("la función valida la forma y deja las reglas a la base, para devolver su código", () => {
  const cuerpo = { gimnasioId: "b0000000-0000-4000-8000-000000000001", ...pedido, secciones: ["fotos"] };
  expect(pedidoFuncionInformeSchema.safeParse(cuerpo).success).toBe(true);
  expect(pedidoFuncionInformeSchema.safeParse({ ...cuerpo, otro: 1 }).success).toBe(false);
  expect(pedidoFuncionInformeSchema.safeParse({ ...cuerpo, desde: "ayer" }).success).toBe(false);
});

it("el nombre del archivo lleva solo el rango", () =>
  expect(nombreArchivoInforme("2026-11-18", "2026-12-15")).toBe("informe-2026-11-18-a-2026-12-15.pdf"));

const item = (kcal: number, proteinasG: number, carbohidratosG = 100, grasasG = 40) => ({
  nombre: "Plato de prueba",
  gramos: 100,
  kcal,
  proteinasG,
  carbohidratosG,
  grasasG,
});
const comida = (fecha: string, kcal: number, proteinasG: number) => ({
  fecha,
  momento: "almuerzo" as const,
  momentoNombre: null,
  items: [item(kcal, proteinasG)],
});

const base: DatosInforme = {
  gimnasioId: "b0000000-0000-4000-8000-000000000001",
  cadena: "Cadena Norte",
  nombre: "Ana Ejemplo",
  desde: "2026-12-02",
  hasta: "2026-12-15",
  secciones: ["comidas", "fotos", "peso", "entrenamientos"],
  color: "#4cc3ff",
  zonaHoraria: "America/Argentina/Buenos_Aires",
  sinNutricion: false,
};

describe("armarContenidoInforme: comidas", () => {
  // Semana 30/11–6/12: 5 días con comidas. Semana 7/12–13/12: 3. Semana 14–15/12: ninguno.
  const informe = armarContenidoInforme({
    ...base,
    comidas: [
      comida("2026-12-10", 2100, 90),
      comida("2026-12-09", 1800, 90),
      comida("2026-12-08", 1800, 90),
      comida("2026-12-06", 2000, 100),
      comida("2026-12-05", 2000, 100),
      comida("2026-12-04", 2000, 100),
      comida("2026-12-03", 2000, 100),
      comida("2026-12-02", 1000, 100),
    ],
    agua: [{ fecha: "2026-12-10", ml: 750 }],
    metas: [{ vigenteDesde: "2026-11-01", tipoDia: "todos", kcal: 2000, proteinasG: 130, carbohidratosG: 200, grasasG: 60, aguaMl: null }],
    diasConEntreno: ["2026-12-10"],
  });

  it("promedia cada semana sobre sus días con registro, recortada al rango", () => {
    expect(informe.semanas).toEqual([
      expect.objectContaining({ desde: "2026-12-02", hasta: "2026-12-06", diasConRegistro: 5, diasDelRango: 5, promedio: expect.objectContaining({ kcal: 1800, proteinasG: 100 }) }),
      expect.objectContaining({ desde: "2026-12-07", hasta: "2026-12-13", diasConRegistro: 3, diasDelRango: 7, promedio: expect.objectContaining({ kcal: 1900, proteinasG: 90 }) }),
      expect.objectContaining({ desde: "2026-12-14", hasta: "2026-12-15", diasConRegistro: 0, diasDelRango: 2, promedio: null }),
    ]);
  });
  it("promedia el rango y la meta de los días registrados", () => {
    expect(informe.promedio).toMatchObject({ kcal: 1838, proteinasG: 96, carbohidratosG: 100, grasasG: 40, diasConRegistro: 8, diasDelRango: 14 });
    expect(informe.metaPromedio).toMatchObject({ kcal: 2000, proteinasG: 130 });
  });
  it("lista todos los días del rango, del más reciente al más viejo, marcando los de entreno", () => {
    expect(informe.dias).toHaveLength(14);
    expect(informe.dias[0]).toMatchObject({ fecha: "2026-12-15", comidas: [] });
    expect(informe.dias[5]).toMatchObject({ fecha: "2026-12-10", huboEntreno: true, aguaMl: 750 });
    expect(informe.dias.at(-1)!.fecha).toBe("2026-12-02");
  });
});

it("se queda con las 60 fotos más recientes y dice cuántas dejó afuera", () => {
  const fechas = Array.from({ length: 75 }, (_, i) => `2026-12-${String(15 - Math.floor(i / 6)).padStart(2, "0")}`);
  const informe = armarContenidoInforme({
    ...base,
    comidas: [],
    fotos: fechas.map((fecha, i) => ({ fecha, momento: "almuerzo" as const, ruta: `foto-${i}` })).reverse(),
  });
  const rutas = informe.dias.flatMap((d) => d.fotos);
  expect(rutas).toHaveLength(60);
  expect(informe.fotosOmitidas).toBe(15);
  expect(rutas).toContain("foto-0");
  expect(rutas).not.toContain("foto-74");
});

it("sin la sección de comidas no hay días, semanas ni promedios", () => {
  const informe = armarContenidoInforme({ ...base, secciones: ["entrenamientos"], entrenamientos: [] });
  expect(informe.dias).toEqual([]);
  expect(informe.semanas).toEqual([]);
  expect(informe.promedio).toBeNull();
});

it("calcula la variación de peso entre el primer y el último registro", () => {
  const informe = armarContenidoInforme({ ...base, peso: [{ fecha: "2026-12-02", kg: 68.4 }, { fecha: "2026-12-09", kg: 67.9 }, { fecha: "2026-12-14", kg: 67.3 }] });
  expect(informe.variacionPeso).toEqual({ kg: -1.1, dias: 12 });
  expect(armarContenidoInforme({ ...base, peso: [{ fecha: "2026-12-02", kg: 68.4 }] }).variacionPeso).toBeNull();
});

it("totaliza los entrenamientos", () => {
  const sesion = (fecha: string, duracionS: number | null, volumenKg: number) => ({ fecha, titulo: "Piernas", duracionS, volumenKg, ejercicios: [] });
  const informe = armarContenidoInforme({ ...base, entrenamientos: [sesion("2026-12-12", 3480, 6420), sesion("2026-12-12", null, 100), sesion("2026-12-08", 2100, 0)] });
  expect(informe.totalesEntreno).toEqual({ sesiones: 3, duracionS: 5580, volumenKg: 6520, diasEntrenados: 2, diasDelRango: 14 });
});

it("sabe cuándo no hay nada para mostrar", () => {
  expect(armarContenidoInforme({ ...base, comidas: [], agua: [], peso: [], entrenamientos: [] }).sinDatos).toBe(true);
  expect(armarContenidoInforme({ ...base, comidas: [], agua: [{ fecha: "2026-12-10", ml: 100 }] }).sinDatos).toBe(false);
});

it("valida la respuesta de la base", () => {
  expect(datosInformeSchema.safeParse(base).success).toBe(true);
  expect(datosInformeSchema.safeParse({ ...base, zonaHoraria: 3 }).success).toBe(false);
});

describe("formato del informe", () => {
  it("escribe fechas y números como en la app", () => {
    expect(fechaLarga("2026-11-18")).toBe("miércoles 18/11/2026");
    expect(numeroDeInforme(1840)).toBe("1.840");
    expect(numeroDeInforme(68.4)).toBe("68,4");
  });
  it.each([
    [58 * 60, "58 min"],
    [13 * 3600 + 20 * 60, "13 h 20 min"],
    [70, "1 min"],
  ])("duración de %i segundos", (s, texto) => expect(duracionDeInforme(s)).toBe(texto));
  const serie = { pesoKg: null, reps: null, duracionS: null, distanciaM: null };
  it.each([
    [{ pesoKg: 80, reps: 8 }, "80 kg × 8"],
    [{ reps: 12 }, "12 reps"],
    [{ duracionS: 70 }, "1 min 10 s"],
    [{ duracionS: 45 }, "45 s"],
    [{ distanciaM: 5200, duracionS: 2100 }, "5,2 km · 35 min"],
    [{ distanciaM: 400 }, "400 m"],
    [{}, "—"],
  ])("serie %j", (valores, texto) => expect(serieDeInforme({ ...serie, ...valores })).toBe(texto));
  it("arma el pie y los avisos", () => {
    expect(textosInforme.pagina(2, 6)).toBe("página 2 de 6");
    expect(textosInforme.fotosOmitidas(60, 15)).toBe("Se incluyen las 60 fotos más recientes; quedaron afuera 15.");
  });
});
