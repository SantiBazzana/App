import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIAS_ALIMENTO, type Plato } from "@app/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { armarCatalogo, RUTAS, type Catalogo } from "../../../../../tools/importar-alimentos";

/**
 * C-21 (tarea 4.4, design D6): el catálogo versionado en `data/alimentos/` tal como se va a cargar.
 * Corre sin base: arma el catálogo desde los archivos y revisa cantidades, cobertura y errores.
 */

const RAIZ = fileURLToPath(new URL("../../../../../", import.meta.url));
let catalogo: Catalogo;
let platos: Plato[];

beforeAll(async () => {
  catalogo = await armarCatalogo(RAIZ);
  platos = JSON.parse(await readFile(join(RAIZ, RUTAS.platos), "utf8")) as Plato[];
});

describe("Catálogo versionado de alimentos", () => {
  it("no tiene errores (valores, nombres repetidos, márgenes, ingredientes, recetas)", () => {
    expect(catalogo.errores).toEqual([]);
  });

  it("Catálogo de USDA elegido: entre 400 y 600 alimentos", () => {
    const usda = catalogo.alimentos.filter((a) => a.fuente === "usda");
    expect(usda.length).toBeGreaterThanOrEqual(400);
    expect(usda.length).toBeLessThanOrEqual(600);
  });

  it("Comidas típicas: entre 40 y 60, todas con su receta citada", () => {
    expect(platos.length).toBeGreaterThanOrEqual(40);
    expect(platos.length).toBeLessThanOrEqual(60);
    for (const p of platos) expect(p.receta.url, p.clave).toMatch(/^https:\/\//);
  });

  it("Categorías cubiertas: todas salvo suplementos", () => {
    const usadas = new Set(catalogo.alimentos.map((a) => a.categoria));
    const faltan = CATEGORIAS_ALIMENTO.filter((c) => c !== "suplementos" && !usadas.has(c));
    expect(faltan).toEqual([]);
  });

  it("cada alimento tiene al menos una porción casera", () => {
    expect(catalogo.alimentos.filter((a) => a.porciones.length === 0).map((a) => a.nombre)).toEqual([]);
  });
});
