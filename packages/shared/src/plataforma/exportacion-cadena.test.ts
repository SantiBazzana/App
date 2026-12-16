import { describe, expect, it } from "vitest";
import { aCsv, archivosDeExportacion, armarZip, datosDeCadenaSchema, type DatosDeCadena } from "./exportacion-cadena";

const datos: DatosDeCadena = {
  slug: "cadena-oeste",
  sedes: [{ nombre: "Centro", direccion: "Calle Ficticia 100", estado: "activa" }],
  personal: [],
  socios: [{ nombre: "Ana; la primera", email: "ana@ejemplo.test", rol: "socio", sedes: "Centro", alta: "2026-03-01" }],
  ejercicios: [],
  maquinas: [],
  rutinas: [],
  desafios: [],
  metricas: [{ mes: "2026-11", sede: "Centro", altas: 3, entrenamientos: 40, socios_que_entrenaron: 12 }],
};

describe("CSV de la exportación (C-54)", () => {
  it("usa punto y coma, BOM y comillas donde hace falta", () => {
    expect(aCsv(["nombre", "cantidad"], [{ nombre: 'Pre;ss "A"', cantidad: 2 }])).toBe('﻿nombre;cantidad\r\n"Pre;ss ""A""";2\r\n');
  });

  it("neutraliza las celdas que Excel tomaría como fórmula", () => {
    expect(aCsv(["a"], [{ a: "=HYPERLINK(1)" }])).toContain("'=HYPERLINK(1)");
    expect(aCsv(["a"], [{ a: "+54" }])).toContain("'+54");
  });

  it("sin filas deja solo el encabezado y los nulos van vacíos", () => {
    expect(aCsv(["a", "b"], [])).toBe("﻿a;b\r\n");
    expect(aCsv(["a", "b"], [{ a: null, b: undefined }])).toBe("﻿a;b\r\n;\r\n");
  });

  it("arma un archivo por tema", () => {
    const archivos = archivosDeExportacion(datosDeCadenaSchema.parse(datos));
    expect(archivos.map((a) => a.nombre)).toEqual([
      "sedes.csv",
      "personal.csv",
      "socios.csv",
      "ejercicios.csv",
      "maquinas.csv",
      "rutinas.csv",
      "desafios.csv",
      "metricas.csv",
    ]);
    expect(archivos[2]?.contenido).toContain('"Ana; la primera";ana@ejemplo.test;socio;Centro;2026-03-01');
  });
});

describe("ZIP sin compresión (C-54)", () => {
  it("guarda cada archivo con su CRC y el directorio al final", () => {
    const zip = armarZip([{ nombre: "a.txt", contenido: "123456789" }]);
    const vista = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    expect(vista.getUint32(0, true)).toBe(0x04034b50);
    // CRC-32 de referencia de "123456789".
    expect(vista.getUint32(14, true)).toBe(0xcbf43926);
    expect(vista.getUint32(18, true)).toBe(9);
    expect(vista.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    expect(vista.getUint16(zip.length - 12, true)).toBe(1);
    expect(new TextDecoder().decode(zip.slice(30, 35))).toBe("a.txt");
    expect(new TextDecoder().decode(zip.slice(35, 44))).toBe("123456789");
  });
});
