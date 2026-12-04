import type { SerieAnterior } from "@/offline/tipos";
import {
  columnasDe,
  conteoDeSeries,
  etiquetasDeSeries,
  formatearAnterior,
  leerValor,
  valorEnCelda,
} from "./sesion";

const anterior = (v: Partial<SerieAnterior>): SerieAnterior => ({
  numero: 1,
  tipoSerie: "normal",
  pesoKg: null,
  reps: null,
  duracionS: null,
  distanciaM: null,
  rpe: null,
  rir: null,
  ...v,
});

describe("columnasDe", () => {
  it("da las columnas de valores de los 8 tipos (RN-EJ-03)", () => {
    expect(columnasDe("peso_reps")).toEqual(["peso", "reps"]);
    expect(columnasDe("reps_peso_corporal")).toEqual(["reps"]);
    expect(columnasDe("peso_corporal_lastre")).toEqual(["lastre", "reps"]);
    expect(columnasDe("peso_corporal_asistido")).toEqual(["asistencia", "reps"]);
    expect(columnasDe("duracion")).toEqual(["tiempo"]);
    expect(columnasDe("duracion_peso")).toEqual(["peso", "tiempo"]);
    expect(columnasDe("distancia_duracion")).toEqual(["km", "tiempo"]);
    expect(columnasDe("peso_distancia")).toEqual(["peso", "metros"]);
  });
});

describe("formatearAnterior", () => {
  it("muestra peso por repeticiones en la unidad del socio", () => {
    expect(formatearAnterior(anterior({ pesoKg: 60, reps: 8 }), "peso_reps", "kg")).toBe("60 kg × 8");
    expect(formatearAnterior(anterior({ pesoKg: 40, reps: 10 }), "peso_reps", "lb")).toBe("88,2 lb × 10");
  });

  it("marca el lastre con + y la asistencia con −", () => {
    expect(formatearAnterior(anterior({ pesoKg: 10, reps: 8 }), "peso_corporal_lastre", "kg")).toBe("+10 kg × 8");
    expect(formatearAnterior(anterior({ pesoKg: 20, reps: 8 }), "peso_corporal_asistido", "kg")).toBe("−20 kg × 8");
  });

  it("muestra tiempo, distancia y repeticiones solas", () => {
    expect(formatearAnterior(anterior({ duracionS: 45 }), "duracion", "kg")).toBe("0:45");
    expect(formatearAnterior(anterior({ distanciaM: 3000, duracionS: 1110 }), "distancia_duracion", "kg")).toBe("3 km · 18:30");
    expect(formatearAnterior(anterior({ pesoKg: 20, duracionS: 60 }), "duracion_peso", "kg")).toBe("20 kg · 1:00");
    expect(formatearAnterior(anterior({ pesoKg: 50, distanciaM: 20 }), "peso_distancia", "kg")).toBe("50 kg · 20 m");
    expect(formatearAnterior(anterior({ reps: 12 }), "reps_peso_corporal", "kg")).toBe("12 reps");
  });

  it("muestra un guion si no hay nada de la última vez (RN-EN-02)", () => {
    expect(formatearAnterior(undefined, "peso_reps", "kg")).toBe("—");
    expect(formatearAnterior(anterior({}), "peso_reps", "kg")).toBe("—");
  });
});

describe("etiquetasDeSeries", () => {
  it("numera las normales sin contar los calentamientos y marca los otros tipos", () => {
    expect(etiquetasDeSeries(["calentamiento", "normal", "normal", "fallo"])).toEqual(["C", "1", "2", "F"]);
    expect(etiquetasDeSeries(["normal", "drop", "normal"])).toEqual(["1", "D", "2"]);
  });

  it("deja numeradas 1 y 2 las normales cuando la primera pasa a calentamiento", () => {
    expect(etiquetasDeSeries(["calentamiento", "normal", "normal"])).toEqual(["C", "1", "2"]);
  });
});

describe("valorEnCelda", () => {
  it("muestra el peso en la unidad del socio con coma decimal", () => {
    expect(valorEnCelda({ pesoKg: 42.5 }, "peso", "kg")).toBe("42,5");
    expect(valorEnCelda({ pesoKg: 45.359237 }, "peso", "lb")).toBe("100");
  });

  it("muestra tiempo, km, metros y repeticiones; vacío si no hay valor", () => {
    expect(valorEnCelda({ duracionS: 105 }, "tiempo", "kg")).toBe("1:45");
    expect(valorEnCelda({ distanciaM: 3500 }, "km", "kg")).toBe("3,5");
    expect(valorEnCelda({ distanciaM: 20 }, "metros", "kg")).toBe("20");
    expect(valorEnCelda({ reps: 8 }, "reps", "kg")).toBe("8");
    expect(valorEnCelda({ reps: null }, "reps", "kg")).toBe("");
  });
});

describe("leerValor", () => {
  it("convierte libras a kg sin redondear (RN-EN-09)", () => {
    const leido = leerValor("100", "peso", "lb");
    expect(leido.ok && leido.valor).toBeCloseTo(45.359237, 6);
  });

  it("acepta coma decimal en kg", () => {
    expect(leerValor("42,5", "peso", "kg")).toEqual({ ok: true, campo: "pesoKg", valor: 42.5 });
    expect(leerValor(" 10 ", "lastre", "kg")).toEqual({ ok: true, campo: "pesoKg", valor: 10 });
  });

  it("lee el tiempo como m:ss, h:mm:ss o minutos", () => {
    expect(leerValor("1:45", "tiempo", "kg")).toEqual({ ok: true, campo: "duracionS", valor: 105 });
    expect(leerValor("1:02:05", "tiempo", "kg")).toEqual({ ok: true, campo: "duracionS", valor: 3725 });
    expect(leerValor("2", "tiempo", "kg")).toEqual({ ok: true, campo: "duracionS", valor: 120 });
  });

  it("guarda la distancia en metros: km en distancia y duración, metros en peso y distancia", () => {
    expect(leerValor("3,5", "km", "kg")).toEqual({ ok: true, campo: "distanciaM", valor: 3500 });
    expect(leerValor("20", "metros", "kg")).toEqual({ ok: true, campo: "distanciaM", valor: 20 });
  });

  it("un campo vacío borra el valor", () => {
    expect(leerValor("", "reps", "kg")).toEqual({ ok: true, campo: "reps", valor: null });
  });

  it("rechaza valores inválidos con el motivo", () => {
    expect(leerValor("0", "reps", "kg")).toEqual({ ok: false, motivo: "reps" });
    expect(leerValor("8,5", "reps", "kg")).toEqual({ ok: false, motivo: "reps" });
    expect(leerValor("1001", "peso", "kg")).toEqual({ ok: false, motivo: "peso" });
    expect(leerValor("abc", "peso", "kg")).toEqual({ ok: false, motivo: "peso" });
    expect(leerValor("1:75", "tiempo", "kg")).toEqual({ ok: false, motivo: "tiempo" });
    expect(leerValor("-3", "km", "kg")).toEqual({ ok: false, motivo: "distancia" });
  });
});

describe("conteoDeSeries", () => {
  it("cuenta las series marcadas y las que quedan sin marcar", () => {
    const ejercicios = [
      { series: [{ completada: true }, { completada: false }] },
      { series: [{ completada: true }, { completada: true }, { completada: false }] },
    ];
    expect(conteoDeSeries(ejercicios)).toEqual({ marcadas: 3, sinMarcar: 2 });
    expect(conteoDeSeries([])).toEqual({ marcadas: 0, sinMarcar: 0 });
  });
});
