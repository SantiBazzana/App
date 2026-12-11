import { describe, expect, it } from "vitest";
import { camposDeFila, ejercicioParaGuardar, erroresDeFilas, filaDesdeEjercicio, filaNueva, type FilaEditor } from "./editor-rutina";

/** C-39 (tarea 3.3, design D7): filas del editor ↔ ejercicios de la rutina, en kg, segundos y metros. */

const SENTADILLA = "f1000000-0000-4000-8000-000000000002";
const PLANCHA = "f1000000-0000-4000-8000-000000000020";

const base = { ejercicioId: SENTADILLA, nombre: "Sentadilla", detalle: "Barra · Cuádriceps", tipoEjercicio: "peso_reps" as const, borrado: false };
const fila = (extra: Partial<FilaEditor> = {}): FilaEditor => ({ ...filaNueva(base, "a"), ...extra });

describe("filaDesdeEjercicio: lo guardado se muestra en la unidad de la persona", () => {
  const guardado = {
    ...base,
    grupoSuperserie: 1,
    seriesObjetivo: 3,
    pesoObjetivoKg: 60,
    repsObjetivo: null,
    repsMin: 8,
    repsMax: 10,
    duracionObjetivoS: null,
    distanciaObjetivoM: null,
    descansoS: 90,
    notas: "Bajá lento",
  };

  it("En kg, tal cual", () => {
    expect(filaDesdeEjercicio(guardado, "kg", "x")).toMatchObject({ series: "3", repsMin: "8", repsMax: "10", peso: "60", descanso: "90", notas: "Bajá lento", grupoSuperserie: 1 });
  });

  it("En libras, convertido y redondeado a un decimal", () => {
    expect(filaDesdeEjercicio(guardado, "lb", "x").peso).toBe("132.3");
  });

  it("Reps fijas: van en el mínimo y el máximo queda vacío", () => {
    expect(filaDesdeEjercicio({ ...guardado, repsObjetivo: 12, repsMin: null, repsMax: null }, "kg", "x")).toMatchObject({ repsMin: "12", repsMax: "" });
  });
});

describe("ejercicioParaGuardar: lo tipeado se guarda en kg", () => {
  it("Convierte libras a kilos (regla dura 7)", () => {
    const e = ejercicioParaGuardar(fila({ peso: "45" }), "lb");
    expect(e.pesoObjetivoKg).toBeCloseTo(20.4117, 3);
  });

  it("Acepta coma decimal", () => {
    expect(ejercicioParaGuardar(fila({ peso: "22,5" }), "kg").pesoObjetivoKg).toBe(22.5);
  });

  it("Rango de reps: mínimo y máximo distintos", () => {
    expect(ejercicioParaGuardar(fila({ repsMin: "8", repsMax: "12" }), "kg")).toMatchObject({ repsObjetivo: null, repsMin: 8, repsMax: 12 });
  });

  it("Reps fijas: un solo valor o los dos iguales", () => {
    expect(ejercicioParaGuardar(fila({ repsMin: "10", repsMax: "" }), "kg")).toMatchObject({ repsObjetivo: 10, repsMin: null, repsMax: null });
    expect(ejercicioParaGuardar(fila({ repsMin: "10", repsMax: "10" }), "kg")).toMatchObject({ repsObjetivo: 10, repsMin: null, repsMax: null });
    expect(ejercicioParaGuardar(fila({ repsMin: "", repsMax: "10" }), "kg")).toMatchObject({ repsObjetivo: 10, repsMin: null, repsMax: null });
  });

  it("Vacío es null", () => {
    expect(ejercicioParaGuardar(fila(), "kg")).toMatchObject({ seriesObjetivo: null, pesoObjetivoKg: null, descansoS: null, notas: null });
  });

  it("Descarta los campos que no son del tipo del ejercicio (RN-EJ-03)", () => {
    const plancha = filaNueva({ ...base, ejercicioId: PLANCHA, tipoEjercicio: "duracion" }, "b");
    const e = ejercicioParaGuardar({ ...plancha, duracion: "30", peso: "10", repsMin: "8" }, "kg");
    expect(e).toMatchObject({ duracionObjetivoS: 30, pesoObjetivoKg: null, repsObjetivo: null, repsMin: null });
  });
});

describe("camposDeFila", () => {
  it("Muestra solo los objetivos de su tipo", () => {
    expect(camposDeFila("peso_reps")).toEqual(["reps", "peso"]);
    expect(camposDeFila("duracion")).toEqual(["duracion"]);
    expect(camposDeFila("distancia_duracion")).toEqual(["distancia", "duracion"]);
  });
});

describe("erroresDeFilas: el mismo esquema que la app (rutinaSchema)", () => {
  it("Rango invertido", () => {
    const errores = erroresDeFilas([fila({ repsMin: "12", repsMax: "8" })], "kg");
    expect(errores.get("a")).toBe("El mínimo no puede ser mayor que el máximo.");
  });

  it("Número inválido", () => {
    expect(erroresDeFilas([fila({ series: "tres" })], "kg").get("a")).toBeTruthy();
    expect(erroresDeFilas([fila({ series: "2.5" })], "kg").get("a")).toBeTruthy();
  });

  it("Sin errores", () => {
    expect(erroresDeFilas([fila({ series: "3", repsMin: "8", repsMax: "10", peso: "40" })], "kg").size).toBe(0);
  });
});
