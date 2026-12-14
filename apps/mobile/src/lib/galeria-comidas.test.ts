import { agruparPorDia, comidaDesdeServidor, enmascararHora, tituloDelDia, type FilaComidaGaleria } from "./galeria-comidas";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const item = (id: string, nombre: string, kcal: number) => ({
  id,
  nombre,
  kcal,
  proteinas_g: 10,
  carbohidratos_g: 20,
  grasas_g: 5,
  alimento_id: null,
  receta_id: null,
  porcion_id: null,
  cantidad_porciones: null,
  gramos: 100,
  origen: "manual" as const,
  creado_en: `2026-12-14T12:00:0${id.length % 10}Z`,
  porcion_alimento: null,
});

// Los tests de Jest corren en la zona del equipo: las marcas sin "Z" son hora local.
const fila = (extra: Partial<FilaComidaGaleria> = {}): FilaComidaGaleria => ({
  id: "c1",
  fecha_local: "2026-12-14",
  momento: "almuerzo",
  hora_local: null,
  nota: null,
  creado_en: "2026-12-14T13:05:00",
  item_registro_comida: [item("a", "Milanesa de carne frita", 461), item("bb", "Puré de papas", 180)],
  foto_comida: [],
  ...extra,
});

describe("comidaDesdeServidor (C-30)", () => {
  it("suma los totales de sus ítems", () => {
    const c = comidaDesdeServidor(fila());
    expect(c.items.map((i) => i.nombre)).toEqual(["Milanesa de carne frita", "Puré de papas"]);
    expect(c.totales).toMatchObject({ kcal: 641, proteinasG: 20, carbohidratosG: 40, grasasG: 10 });
  });

  it("toma la foto venga como lista o como objeto", () => {
    const foto = { id: "f1", storage_path: "yo/norte/f1.jpg" };
    expect(comidaDesdeServidor(fila({ foto_comida: [foto] })).foto).toEqual({ id: "f1", ruta: "yo/norte/f1.jpg" });
    expect(comidaDesdeServidor(fila({ foto_comida: foto })).foto).toEqual({ id: "f1", ruta: "yo/norte/f1.jpg" });
    expect(comidaDesdeServidor(fila()).foto).toBeNull();
  });

  it("usa la hora cargada por el socio", () => {
    const c = comidaDesdeServidor(fila({ hora_local: "08:10:00" }));
    expect(c).toMatchObject({ hora: "8:10", horaCargada: "08:10", horaEsDeCarga: false });
  });

  it("sin hora cargada, usa la de registro si fue el mismo día", () => {
    expect(comidaDesdeServidor(fila())).toMatchObject({ hora: "13:05", horaCargada: null, horaEsDeCarga: true });
  });

  it("registrada otro día, no muestra hora", () => {
    const c = comidaDesdeServidor(fila({ fecha_local: "2026-12-13" }));
    expect(c).toMatchObject({ hora: null, horaEsDeCarga: false });
  });
});

describe("agruparPorDia", () => {
  const comida = (id: string, fecha: string, momento: FilaComidaGaleria["momento"]) =>
    comidaDesdeServidor(fila({ id, fecha_local: fecha, momento }));

  it("un día partido entre dos páginas queda en un solo grupo, sin repetidas", () => {
    const paginas = [
      [comida("a", "2026-12-14", "desayuno"), comida("b", "2026-12-13", "almuerzo")],
      [comida("b", "2026-12-13", "almuerzo"), comida("c", "2026-12-13", "cena")],
    ];
    expect(agruparPorDia(paginas).map((d) => [d.fecha, d.comidas.map((c) => c.id)])).toEqual([
      ["2026-12-14", ["a"]],
      ["2026-12-13", ["b", "c"]],
    ]);
  });

  it("ordena los días del más nuevo al más viejo y las comidas por momento", () => {
    const dias = agruparPorDia([[comida("x", "2026-12-12", "cena"), comida("y", "2026-12-14", "cena"), comida("z", "2026-12-14", "desayuno")]]);
    expect(dias.map((d) => [d.fecha, d.comidas.map((c) => c.momento)])).toEqual([
      ["2026-12-14", ["desayuno", "cena"]],
      ["2026-12-12", ["cena"]],
    ]);
  });
});

describe("tituloDelDia", () => {
  it("nombra hoy y ayer, con la fecha al lado", () => {
    expect(tituloDelDia("2026-12-14", "2026-12-14")).toEqual({ titulo: "Hoy", detalle: "lunes 14 de diciembre" });
    expect(tituloDelDia("2026-12-13", "2026-12-14")).toEqual({ titulo: "Ayer", detalle: "domingo 13 de diciembre" });
  });

  it("los demás días muestran la fecha", () => {
    expect(tituloDelDia("2026-12-12", "2026-12-14")).toEqual({ titulo: "Sábado 12 de diciembre", detalle: null });
  });
});

describe("enmascararHora", () => {
  it.each([["8", "8"], ["21", "21"], ["810", "8:10"], ["2130", "21:30"], ["21:30", "21:30"], ["123456", "12:34"]])("%s → %s", (entrada, salida) => {
    expect(enmascararHora(entrada)).toBe(salida);
  });
});
