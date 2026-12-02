import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CAMPOS_POR_TIPO_EJERCICIO, TIPOS_EJERCICIO, type CampoSerie } from "./enums";

// C-14 (D2): la base valida los campos de cada serie con `privado.campos_de_tipo`, una copia de
// CAMPOS_POR_TIPO_EJERCICIO. Este test lee la migración y avisa si las dos tablas divergen.
const migracion = readFileSync(
  fileURLToPath(new URL("../../../../supabase/migrations/20261209120000_entrenamientos.sql", import.meta.url)),
  "utf8",
);

const COLUMNA: Record<CampoSerie, string> = {
  pesoKg: "peso_kg",
  reps: "reps",
  duracionS: "duracion_s",
  distanciaM: "distancia_m",
};

function camposEnLaBase(): Record<string, string[]> {
  const cuerpo = /function privado\.campos_de_tipo[\s\S]*?\$\$([\s\S]*?)\$\$/.exec(migracion)?.[1] ?? "";
  const campos: Record<string, string[]> = {};
  for (const [, tipo, lista] of cuerpo.matchAll(/when '(\w+)' then array\[([^\]]*)\]/g)) {
    campos[tipo!] = [...lista!.matchAll(/'(\w+)'/g)].map((m) => m[1]!).sort();
  }
  return campos;
}

describe("campos por tipo de ejercicio: base = packages/shared (C-14, D2)", () => {
  it("cada tipo admite los mismos campos", () => {
    const esperado = Object.fromEntries(
      TIPOS_EJERCICIO.map((tipo) => [tipo, CAMPOS_POR_TIPO_EJERCICIO[tipo].map((c) => COLUMNA[c]).sort()]),
    );
    expect(camposEnLaBase()).toEqual(esperado);
  });
});
