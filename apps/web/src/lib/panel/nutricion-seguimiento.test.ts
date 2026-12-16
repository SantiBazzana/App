import { describe, expect, it, vi } from "vitest";

import { columnasDeMedidas, firmarFotosDeFicha, objetivosPermitidos, queComparte, resumenDePeso } from "./nutricion-seguimiento";

const medida = (extra: object = {}) => ({
  fecha: "2026-12-15", pesoKg: null, grasaPct: null, cinturaCm: null, caderaCm: null, brazoCm: null, piernaCm: null, zonas: [], ...extra,
});

describe("Requirement: El socio comparte cada cosa por separado (C-55b)", () => {
  it("la ficha dice qué comparte y qué no, con las comidas siempre", () => {
    expect(queComparte(["peso"], false)).toEqual([
      { clave: "comidas", estado: "si" },
      { clave: "fotos", estado: "no" },
      { clave: "peso", estado: "si" },
      { clave: "medidas", estado: "no" },
      { clave: "fotos_progreso", estado: "no" },
    ]);
  });

  it("en un menor las fotos de progreso no están disponibles", () => {
    expect(queComparte([], true).at(-1)).toEqual({ clave: "fotos_progreso", estado: "menor" });
  });
});

describe("peso y medidas de la ficha", () => {
  it("toma el último peso y la diferencia con el primero del período", () => {
    expect(resumenDePeso([{ fecha: "2026-10-21", kg: 65.4 }, { fecha: "2026-12-15", kg: 64.1 }])).toEqual({ ultimo: 64.1, cambio: -1.3 });
    expect(resumenDePeso([{ fecha: "2026-12-15", kg: 64.1 }])).toEqual({ ultimo: 64.1, cambio: null });
    expect(resumenDePeso([])).toBeNull();
  });

  it("muestra solo las columnas con datos, zonas propias incluidas", () => {
    const { columnas, filas } = columnasDeMedidas([
      medida({ cinturaCm: 71.5, zonas: [{ nombre: "Abdominal", tipo: "pliegue", valor: 14 }] }),
      medida({ fecha: "2026-11-17", cinturaCm: 73, caderaCm: 97 }),
    ]);
    expect(columnas).toEqual([
      { clave: "cinturaCm" },
      { clave: "caderaCm" },
      { clave: "zona:pliegue:Abdominal", nombre: "Abdominal", unidad: "mm" },
    ]);
    expect(filas).toEqual([
      { fecha: "2026-12-15", valores: [71.5, null, 14] },
      { fecha: "2026-11-17", valores: [73, 97, null] },
    ]);
  });
});

describe("fotos de la ficha", () => {
  it("firma por 10 minutos solo las rutas que devolvió la base", async () => {
    const createSignedUrls = vi.fn(async (rutas: string[]) => ({ data: rutas.map((path) => ({ path, signedUrl: `https://x/${path}` })), error: null }));
    const from = vi.fn(() => ({ createSignedUrls }));
    const r = await firmarFotosDeFicha({ storage: { from } } as never, {
      comidas: [{ fotoRuta: "a.jpg" }, {}],
      fotosProgreso: [{ ruta: "p.jpg" }],
    });
    expect(from.mock.calls).toEqual([["fotos-comida"], ["fotos-progreso"]]);
    expect(createSignedUrls).toHaveBeenCalledWith(["a.jpg"], 600);
    expect(r).toEqual({ comida: { "a.jpg": "https://x/a.jpg" }, progreso: { "p.jpg": "https://x/p.jpg" } });
  });

  it("sin fotos o sin clave de servicio no pide nada", async () => {
    expect(await firmarFotosDeFicha(null, { comidas: [{ fotoRuta: "a.jpg" }] })).toEqual({ comida: {}, progreso: {} });
  });
});

describe("Requirement: Déficit en menores", () => {
  it("«bajar grasa» se ofrece a un menor solo habilitado", () => {
    expect(objetivosPermitidos({ esMenor: true, deficitHabilitado: false })).toEqual(["mantener", "ganar_musculo"]);
    expect(objetivosPermitidos({ esMenor: true, deficitHabilitado: true })).toBeUndefined();
    expect(objetivosPermitidos({ esMenor: false, deficitHabilitado: false })).toBeUndefined();
  });
});
