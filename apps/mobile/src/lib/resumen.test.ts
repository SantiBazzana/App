import { ejerciciosDelResumen, valorDeRecord, visibilidadInicial } from "./resumen";

const OTORGADO = { tipo: "compartir_entrenador" as const, version: "v1", otorgadoEn: "2026-11-28T10:00:00Z" };

describe("Requirement: Visibilidad para el entrenador (valor inicial)", () => {
  it("Con el consentimiento vigente y la preferencia activada: visible", () => {
    expect(visibilidadInicial({ cargados: true, vigentes: [OTORGADO], preferencia: true })).toBe(true);
  });

  it("Con el consentimiento y la preferencia apagada: privado", () => {
    expect(visibilidadInicial({ cargados: true, vigentes: [OTORGADO], preferencia: false })).toBe(false);
  });

  it("Sin consentimiento (o retirado): privado aunque la preferencia esté activada", () => {
    expect(visibilidadInicial({ cargados: true, vigentes: [], preferencia: true })).toBe(false);
  });

  it("Consentimientos sin cargar (caché vacía): privado", () => {
    expect(visibilidadInicial({ cargados: false, vigentes: [OTORGADO], preferencia: true })).toBe(false);
  });

  it("Otros consentimientos no cuentan", () => {
    const otro = { ...OTORGADO, tipo: "compartir_profesional" as const };
    expect(visibilidadInicial({ cargados: true, vigentes: [otro], preferencia: true })).toBe(false);
  });
});

describe("valorDeRecord: en la unidad del socio", () => {
  it("peso en kg y en lb", () => {
    expect(valorDeRecord("mayor_peso", 105, "kg")).toBe("105 kg");
    expect(valorDeRecord("mejor_1rm", 100, "lb")).toBe("220,5 lb");
  });
  it("repeticiones, distancia y tiempo", () => {
    expect(valorDeRecord("mas_reps", 15, "kg")).toBe("15 reps");
    expect(valorDeRecord("mayor_distancia", 5250, "kg")).toBe("5,3 km");
    expect(valorDeRecord("mayor_duracion", 95, "kg")).toBe("1:35");
  });
});

describe("ejerciciosDelResumen: series locales + músculos del catálogo", () => {
  const serie = { id: "s1", numero: 1, tipoSerie: "normal" as const, pesoKg: 60, reps: 10, duracionS: null, distanciaM: null, rpe: null, rir: null, completada: true, completadaEn: null };
  const ej = (ejercicioId: string) => ({ id: `l-${ejercicioId}`, ejercicioId, tipoEjercicio: "peso_reps" as const, orden: 1, grupoSuperserie: null, nota: null, descansoS: null, series: [serie] });
  const catalogo = [{ id: "banca", nombre: "Press de banca", tipo: "peso_reps" as const, musculoPrimario: "pecho" as const, musculosSecundarios: ["triceps" as const], mediaPath: null }];

  it("todos los ejercicios cuentan para el volumen; solo los del catálogo, para músculos", () => {
    const r = ejerciciosDelResumen([ej("banca"), ej("desconocido")], catalogo);
    expect(r.todos).toHaveLength(2);
    expect(r.conMusculos).toEqual([expect.objectContaining({ musculoPrimario: "pecho", musculosSecundarios: ["triceps"] })]);
  });
});
