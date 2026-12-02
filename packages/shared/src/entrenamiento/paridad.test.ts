import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import casos from "./casos-paridad.json";
import { casosParidadSchema, sqlDeParidad } from "./paridad-sql";
import { recordsDeSerie } from "./records";
import { estimar1RM } from "./uno-rm";
import { kilosEfectivos, volumenSerie } from "./volumen";

// D6 (C-14): el servidor recalcula con una copia en SQL. Estos casos son la fuente común:
// acá se prueban contra packages/shared y el mismo archivo genera el test pgTAP 225.
// Para regenerarlo: `pnpm --filter @app/shared paridad:generar`.
const archivoSql = fileURLToPath(
  new URL("../../../../supabase/tests/225_paridad_calculos.test.sql", import.meta.url),
);
const c = casosParidadSchema.parse(casos);

describe("paridad de cálculos entre packages/shared y la base (C-14, D6)", () => {
  it.each(c.kilosEfectivos)("kilos efectivos: $tipo, $pesoKg kg, corporal $pesoCorporalKg", (caso) => {
    const r = kilosEfectivos(caso.tipo, { tipoSerie: "normal", completada: true, pesoKg: caso.pesoKg }, caso.pesoCorporalKg);
    expect(r.tipo === "kilos" ? r.kg : null).toBe(caso.esperado);
  });

  it.each(c.volumenSerie)("volumen de serie: $tipo $serie", (caso) => {
    const r = volumenSerie(caso.tipo, caso.serie, caso.pesoCorporalKg);
    expect(r.cuenta ? r.volumenKg : null).toBe(caso.esperado);
  });

  it.each(c.estimar1RM)("Epley: $kilos kg × $reps", (caso) => {
    expect(estimar1RM(caso.kilos, caso.reps)).toBe(caso.esperado);
  });

  it.each(c.recordsDeSerie)("récords de serie: $tipo $serie", (caso) => {
    expect(recordsDeSerie(caso.tipo, caso.serie, caso.pesoCorporalKg)).toEqual(caso.esperado);
  });

  it("el test pgTAP generado está al día", () => {
    const generado = sqlDeParidad(c);
    // pnpm expone el nombre del script que se está corriendo.
    if (process.env.npm_lifecycle_event === "paridad:generar") writeFileSync(archivoSql, generado);
    expect(readFileSync(archivoSql, "utf8").replace(/\r\n/g, "\n")).toBe(generado);
  });
});
