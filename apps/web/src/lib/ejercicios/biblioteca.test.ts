import { fileURLToPath } from "node:url";
import { EQUIPAMIENTOS, MINIMO_EJERCICIOS_BIBLIOTECA, MUSCULOS, TIPOS_EJERCICIO } from "@app/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { armarBiblioteca, type Biblioteca } from "../../../../../tools/importar-ejercicios";

/**
 * C-10 (tarea 4.3, design D5): la biblioteca versionada en `data/ejercicios/` tal como se va a cargar.
 * Corre sin base: lee los archivos y los revisa con la misma función que usa el comando.
 */

const RAIZ = fileURLToPath(new URL("../../../../../", import.meta.url));
let biblioteca: Biblioteca;

beforeAll(async () => {
  biblioteca = await armarBiblioteca(RAIZ);
});

/** Ejercicios y plantillas del seed de desarrollo (supabase/seed.sql): la carga los actualiza, no los duplica. */
const DEL_SEED: Record<string, string> = {
  "press-de-banca": "Press de banca",
  "sentadilla-con-barra": "Sentadilla con barra",
  "peso-muerto": "Peso muerto",
  dominadas: "Dominadas",
  "dominadas-asistidas-en-maquina": "Dominadas asistidas en máquina",
  "fondos-con-lastre": "Fondos con lastre",
  plancha: "Plancha",
  "curl-de-biceps-con-mancuernas": "Curl de bíceps con mancuernas",
  "cinta-de-correr": "Cinta de correr",
  "jalon-al-pecho-en-polea": "Jalón al pecho en polea",
  "paseo-del-granjero": "Paseo del granjero",
  "swing-con-pesa-rusa": "Swing con pesa rusa",
};
const PLANTILLAS_DEL_SEED = [
  "torso-pierna-torso",
  "torso-pierna-pierna",
  "empuje-traccion-pierna-empuje",
  "empuje-traccion-pierna-traccion",
  "empuje-traccion-pierna-pierna",
  "cuerpo-completo-principiantes",
];

describe("biblioteca de ejercicios versionada", () => {
  it("pasa la revisión sin problemas", () => {
    expect(biblioteca.problemas).toEqual([]);
  });

  it(`tiene al menos ${MINIMO_EJERCICIOS_BIBLIOTECA} ejercicios y cubre músculos, equipamientos y tipos`, () => {
    expect(biblioteca.ejercicios.length).toBeGreaterThanOrEqual(MINIMO_EJERCICIOS_BIBLIOTECA);
    expect(new Set(biblioteca.ejercicios.map((e) => e.musculoPrimario))).toEqual(new Set(MUSCULOS));
    expect(new Set(biblioteca.ejercicios.map((e) => e.equipamiento))).toEqual(new Set(EQUIPAMIENTOS));
    expect(new Set(biblioteca.ejercicios.map((e) => e.tipo))).toEqual(new Set(TIPOS_EJERCICIO));
  });

  it("conserva la clave y el nombre de los ejercicios del seed", () => {
    for (const [clave, nombre] of Object.entries(DEL_SEED)) {
      expect(biblioteca.ejercicios.find((e) => e.clave === clave)?.nombre, clave).toBe(nombre);
    }
  });

  it("trae las seis plantillas generales con las claves del seed", () => {
    expect(biblioteca.plantillas.map((p) => p.clave).sort()).toEqual([...PLANTILLAS_DEL_SEED].sort());
  });

  it("no usa marcas en los nombres", () => {
    const marcas = /\b(trx|bosu|hevy|crossfit|peloton)\b/i;
    expect(biblioteca.ejercicios.filter((e) => marcas.test(e.nombre)).map((e) => e.nombre)).toEqual([]);
  });
});
