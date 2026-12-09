// El cliente real arranca un temporizador de refresco de sesión que loguea después de los tests.
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

import { archivoDeHistorial, resumenDeHistorial, seriesDesdeServidor } from "./exportar-historial";
import type { FilaDeExportacion } from "@/offline/historial-local";

const BA = "America/Argentina/Buenos_Aires";

const filaServidor = {
  entrenamiento_id: "e1",
  inicio: "2026-12-07T21:42:00+00:00",
  titulo: "Torso",
  ejercicio_orden: 1,
  ejercicio_nombre: "Press de banca",
  tipo_ejercicio: "peso_reps",
  numero: 2,
  tipo_serie: "normal",
  peso_kg: "62.5",
  reps: 10,
  duracion_s: null,
  distancia_m: null,
  rpe: 8.5,
  rir: null,
};

describe("seriesDesdeServidor", () => {
  it("convierte las filas de series_para_exportar, con números y vacíos", () => {
    expect(seriesDesdeServidor([filaServidor])).toEqual([
      {
        entrenamientoId: "e1",
        inicio: "2026-12-07T21:42:00+00:00",
        titulo: "Torso",
        ejercicioNombre: "Press de banca",
        tipoEjercicio: "peso_reps",
        numero: 2,
        tipoSerie: "normal",
        pesoKg: 62.5,
        reps: 10,
        duracionS: null,
        distanciaM: null,
        rpe: 8.5,
        rir: null,
      },
    ]);
  });

  it("rechaza una fila que no tiene la forma esperada", () => {
    expect(() => seriesDesdeServidor([{ ...filaServidor, tipo_serie: "otra" }])).toThrow();
  });
});

const fila = (entrenamientoId: string, cambios: Partial<FilaDeExportacion> = {}): FilaDeExportacion => ({
  entrenamientoId,
  inicio: "2026-12-07T21:42:00Z",
  titulo: "Torso",
  ejercicioNombre: "Press de banca",
  tipoEjercicio: "peso_reps",
  numero: 1,
  tipoSerie: "calentamiento",
  pesoKg: 100,
  reps: 10,
  duracionS: null,
  distanciaM: null,
  rpe: null,
  rir: null,
  ...cambios,
});

describe("resumenDeHistorial", () => {
  it("cuenta entrenamientos distintos y series", () => {
    expect(resumenDeHistorial([fila("a"), fila("a"), fila("b")])).toEqual({ entrenamientos: 2, series: 3 });
    expect(resumenDeHistorial([])).toEqual({ entrenamientos: 0, series: 0 });
  });
});

describe("archivoDeHistorial", () => {
  it("arma el CSV del día con los textos de la app y el peso en libras", () => {
    const archivo = archivoDeHistorial([fila("a")], { unidadPeso: "lb", zona: BA, ahora: new Date("2026-12-08T15:00:00Z") });
    expect(archivo.nombre).toBe("historial-2026-12-08.csv");
    expect(archivo.mimeType).toBe("text/csv");
    expect(archivo.uti).toBe("public.comma-separated-values-text");
    expect(archivo.titulo).toBe("Compartir tu historial");
    expect(archivo.contenido).toBe(
      "﻿Fecha;Entrenamiento;Ejercicio;Tipo de ejercicio;Serie;Tipo de serie;Peso (lb);Repeticiones;Duración (s);Distancia (m);RPE;RIR\r\n" +
        "2026-12-07 18:42;Torso;Press de banca;Peso y repeticiones;1;Calentamiento;220,46;10;;;;\r\n",
    );
  });
});
