import { describe, expect, it } from "vitest";
import { leerCsvSocios, MAX_BYTES_CSV, MAX_FILAS_CSV } from "./csv-socios";

describe("leerCsvSocios (spec alta-masiva-de-socios: validación del listado)", () => {
  it("lee un CSV separado por comas con encabezados en cualquier orden y mayúsculas", () => {
    const r = leerCsvSocios("Email,Nombre,SEDE\nana@ejemplo.test,Ana Ejemplo,Centro\nmarcos@ejemplo.test,Marcos,Norte\n");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valor.filas).toEqual([
      { linea: 2, nombre: "Ana Ejemplo", email: "ana@ejemplo.test", sede: "Centro" },
      { linea: 3, nombre: "Marcos", email: "marcos@ejemplo.test", sede: "Norte" },
    ]);
    expect(r.valor.errores).toEqual([]);
  });

  it("acepta punto y coma, BOM y CRLF (exportado desde una planilla)", () => {
    const r = leerCsvSocios("\uFEFFnombre;email;sede\r\nAna;ana@ejemplo.test;Centro\r\n");
    expect(r.ok && r.valor.filas).toEqual([{ linea: 2, nombre: "Ana", email: "ana@ejemplo.test", sede: "Centro" }]);
  });

  it("respeta comillas con separadores y comillas dobles adentro", () => {
    const r = leerCsvSocios('nombre,email,sede\n"Pérez, Ana ""la profe""",ana@ejemplo.test,"Centro"\n');
    expect(r.ok && r.valor.filas[0]?.nombre).toBe('Pérez, Ana "la profe"');
  });

  it("normaliza el email (minúsculas, sin espacios) y saltea líneas vacías", () => {
    const r = leerCsvSocios("nombre,email,sede\n  Ana  ,  Ana@Ejemplo.TEST ,Centro\n\n   \n");
    expect(r.ok && r.valor.filas).toEqual([{ linea: 2, nombre: "Ana", email: "ana@ejemplo.test", sede: "Centro" }]);
  });

  it("informa cada error con su línea: nombre vacío, email inválido, sede vacía, email repetido", () => {
    const r = leerCsvSocios(
      [
        "nombre,email,sede",
        "Ana,ana@ejemplo.test,Centro",
        ",sin.nombre@ejemplo.test,Norte",
        "Bruno,bruno@,Centro",
        "Carla,carla@ejemplo.test,",
        "Ana bis,ANA@ejemplo.test,Norte",
      ].join("\n"),
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valor.filas.map((f) => f.linea)).toEqual([2]);
    expect(r.valor.errores).toEqual([
      { linea: 3, nombre: "", email: "sin.nombre@ejemplo.test", sede: "Norte", motivo: "NOMBRE_VACIO" },
      { linea: 4, nombre: "Bruno", email: "bruno@", sede: "Centro", motivo: "EMAIL_INVALIDO" },
      { linea: 5, nombre: "Carla", email: "carla@ejemplo.test", sede: "", motivo: "SEDE_VACIA" },
      { linea: 6, nombre: "Ana bis", email: "ana@ejemplo.test", sede: "Norte", motivo: "EMAIL_REPETIDO", lineaOriginal: 2 },
    ]);
  });

  it("rechaza el archivo sin las columnas nombre, email y sede", () => {
    expect(leerCsvSocios("nombre,correo\nAna,ana@ejemplo.test\n")).toEqual({ ok: false, codigo: "COLUMNAS_FALTANTES" });
    expect(leerCsvSocios("")).toEqual({ ok: false, codigo: "ARCHIVO_VACIO" });
  });

  it("rechaza entero un archivo de más de 5000 filas", () => {
    const filas = Array.from({ length: MAX_FILAS_CSV + 1 }, (_, i) => `P${i},p${i}@ejemplo.test,Centro`);
    expect(leerCsvSocios(["nombre,email,sede", ...filas].join("\n"))).toEqual({ ok: false, codigo: "DEMASIADAS_FILAS" });
    const justo = Array.from({ length: MAX_FILAS_CSV }, (_, i) => `P${i},p${i}@ejemplo.test,Centro`);
    const r = leerCsvSocios(["nombre,email,sede", ...justo].join("\n"));
    expect(r.ok && r.valor.filas.length).toBe(MAX_FILAS_CSV);
  });

  it("rechaza un archivo de más de 1 MB", () => {
    expect(leerCsvSocios("nombre,email,sede\n" + "x".repeat(MAX_BYTES_CSV))).toEqual({
      ok: false,
      codigo: "ARCHIVO_DEMASIADO_GRANDE",
    });
  });
});
