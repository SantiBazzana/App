import { describe, expect, it } from "vitest";
import type { TipoEjercicio, TipoSerie } from "../dominio/enums";
import { partirLineaCsv } from "../util/csv";
import { historialACsv, nombreArchivoHistorial, type FilaHistorial, type OpcionesCsvHistorial } from "./csv";

const BA = "America/Argentina/Buenos_Aires";
const BOM = "﻿";

const opciones = (unidadPeso: "kg" | "lb" = "kg"): OpcionesCsvHistorial => ({
  unidadPeso,
  zona: BA,
  encabezados: {
    fecha: "Fecha",
    entrenamiento: "Entrenamiento",
    ejercicio: "Ejercicio",
    tipoEjercicio: "Tipo de ejercicio",
    serie: "Serie",
    tipoSerie: "Tipo de serie",
    pesoKg: "Peso (kg)",
    pesoLb: "Peso (lb)",
    repeticiones: "Repeticiones",
    duracion: "Duración (s)",
    distancia: "Distancia (m)",
    rpe: "RPE",
    rir: "RIR",
  },
  etiquetasTipoSerie: { calentamiento: "Calentamiento", normal: "Normal", fallo: "Al fallo", drop: "Drop set" } satisfies Record<
    TipoSerie,
    string
  >,
  etiquetasTipoEjercicio: {
    peso_reps: "Peso y repeticiones",
    reps_peso_corporal: "Peso corporal",
    peso_corporal_lastre: "Peso corporal con lastre",
    peso_corporal_asistido: "Peso corporal asistido",
    duracion: "Duración",
    duracion_peso: "Duración y peso",
    distancia_duracion: "Distancia y duración",
    peso_distancia: "Peso y distancia",
  } satisfies Record<TipoEjercicio, string>,
});

const fila = (cambios: Partial<FilaHistorial> = {}): FilaHistorial => ({
  inicio: "2026-12-07T21:42:00Z",
  titulo: "Torso",
  ejercicioNombre: "Press de banca",
  tipoEjercicio: "peso_reps",
  numero: 1,
  tipoSerie: "normal",
  pesoKg: 60,
  reps: 10,
  duracionS: null,
  distanciaM: null,
  rpe: null,
  rir: null,
  ...cambios,
});

// Las primeras posiciones se completan con "" para que el destructuring sea `string` con noUncheckedIndexedAccess.
const lineas = (csv: string): [string, string, string, ...string[]] => {
  const [a = "", b = "", c = "", ...resto] = csv.replace(BOM, "").split("\r\n").filter((l) => l !== "");
  return [a, b, c, ...resto];
};
const cantidadDeLineas = (csv: string) => csv.replace(BOM, "").split("\r\n").filter((l) => l !== "").length;

describe("historialACsv", () => {
  it("tiene un encabezado y una fila por serie", () => {
    const filas = [...Array.from({ length: 7 }, (_, i) => fila({ numero: i + 1 })), ...Array.from({ length: 5 }, () => fila())];
    expect(cantidadDeLineas(historialACsv(filas, opciones()))).toBe(13);
    expect(cantidadDeLineas(historialACsv([], opciones()))).toBe(1);
  });

  it("arma el encabezado en orden y con la unidad del peso", () => {
    expect(lineas(historialACsv([], opciones()))[0]).toBe(
      "Fecha;Entrenamiento;Ejercicio;Tipo de ejercicio;Serie;Tipo de serie;Peso (kg);Repeticiones;Duración (s);Distancia (m);RPE;RIR",
    );
    expect(lineas(historialACsv([], opciones("lb")))[0]).toContain(";Peso (lb);");
  });

  it("serie de peso y repeticiones: coma decimal y vacíos", () => {
    const [, l] = lineas(historialACsv([fila({ rpe: 8.5 })], opciones()));
    expect(l).toBe("2026-12-07 18:42;Torso;Press de banca;Peso y repeticiones;1;Normal;60;10;;;8,5;");
  });

  it("serie de distancia: duración y distancia, peso vacío", () => {
    const [, l] = lineas(
      historialACsv(
        [fila({ ejercicioNombre: "Cinta de correr", tipoEjercicio: "distancia_duracion", pesoKg: null, reps: null, duracionS: 600, distanciaM: 1500 })],
        opciones(),
      ),
    );
    expect(l).toBe("2026-12-07 18:42;Torso;Cinta de correr;Distancia y duración;1;Normal;;;600;1500;;");
  });

  it("calentamiento y RIR 0", () => {
    const [, l] = lineas(historialACsv([fila({ tipoSerie: "calentamiento", rir: 0, pesoKg: 62.5 })], opciones()));
    expect(l).toBe("2026-12-07 18:42;Torso;Press de banca;Peso y repeticiones;1;Calentamiento;62,5;10;;;;0");
  });

  it("convierte a libras con dos decimales", () => {
    const csv = historialACsv([fila({ pesoKg: 100 }), fila({ pesoKg: 60 })], opciones("lb"));
    const [, a, b] = lineas(csv);
    expect(a.split(";")[6]).toBe("220,46");
    expect(b.split(";")[6]).toBe("132,28");
  });

  it("pone comillas cuando el valor tiene ; o comillas", () => {
    const [, l] = lineas(historialACsv([fila({ titulo: 'Pecho; "pesado"' })], opciones()));
    expect(l.split(";").slice(0, 3).join(";")).toBe('2026-12-07 18:42;"Pecho; ""pesado"""');
  });

  it("pone comillas cuando el valor tiene un salto de línea", () => {
    const csv = historialACsv([fila({ titulo: "Día\nlargo" })], opciones());
    expect(csv).toContain(';"Día\nlargo";');
  });

  it("empieza con BOM, usa CRLF y conserva acentos", () => {
    const csv = historialACsv([fila({ ejercicioNombre: "Jalón al pecho en polea" })], opciones());
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv).toContain("Jalón al pecho en polea");
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("deja vacíos el título y el nombre que faltan", () => {
    const [, l] = lineas(historialACsv([fila({ titulo: null, ejercicioNombre: null })], opciones()));
    expect(l.startsWith("2026-12-07 18:42;;;Peso y repeticiones;")).toBe(true);
  });

  it("usa la hora local de la zona, aunque cambie el día", () => {
    const [, l] = lineas(historialACsv([fila({ inicio: "2026-12-08T02:05:00Z" })], opciones()));
    expect(l.startsWith("2026-12-07 23:05;")).toBe(true);
    const [, m] = lineas(historialACsv([fila({ inicio: "2026-12-08T03:00:00Z" })], opciones()));
    expect(m.startsWith("2026-12-08 00:00;")).toBe(true);
  });
});

describe("leído como planilla", () => {
  it("cada fila vuelve como 12 columnas con los valores originales", () => {
    const csv = historialACsv(
      [fila({ titulo: 'Pecho; "pesado"', ejercicioNombre: "Jalón al pecho en polea", rpe: 7.5 }), fila({ titulo: null, pesoKg: null })],
      opciones(),
    );
    const filas = lineas(csv).map((l) => partirLineaCsv(l, ";"));
    expect(filas.map((f) => f.length)).toEqual([12, 12, 12]);
    expect(filas[1]!.slice(1, 3)).toEqual(['Pecho; "pesado"', "Jalón al pecho en polea"]);
    expect(filas[1]![10]).toBe("7,5");
    expect(filas[2]![1]).toBe("");
  });
});

describe("nombreArchivoHistorial", () => {
  it("usa la fecha local", () => {
    expect(nombreArchivoHistorial(new Date("2026-12-08T15:00:00Z"), BA)).toBe("historial-2026-12-08.csv");
    expect(nombreArchivoHistorial(new Date("2026-12-09T01:00:00Z"), BA)).toBe("historial-2026-12-08.csv");
  });
});
