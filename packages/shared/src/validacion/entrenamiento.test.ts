import { describe, expect, it } from "vitest";
import {
  entrenamientoSyncSchema,
  MAX_EJERCICIOS_ENTRENAMIENTO,
  MAX_SERIES_EJERCICIO,
  type EntrenamientoSyncEntrada,
} from "./entrenamiento";

const ID = {
  entreno: "e1400000-0000-4000-8000-000000000001",
  cadena: "b0000000-0000-4000-8000-000000000001",
  banca: "f1000000-0000-4000-8000-000000000001",
  plancha: "f1000000-0000-4000-8000-000000000007",
  ej1: "e1400000-0000-4000-8000-000000000101",
  ej2: "e1400000-0000-4000-8000-000000000102",
  s1: "e1400000-0000-4000-8000-000000000201",
} as const;

const serieId = (n: number) => `e1400000-0000-4000-8000-${String(300 + n).padStart(12, "0")}`;

const base = (): EntrenamientoSyncEntrada => ({
  id: ID.entreno,
  gimnasioId: ID.cadena,
  version: 1,
  dispositivoId: "telefono-1",
  titulo: "Torso",
  inicio: "2026-12-01T18:00:00.000Z",
  fin: "2026-12-01T19:05:00.000Z",
  ejercicios: [
    {
      id: ID.ej1,
      ejercicioId: ID.banca,
      tipoEjercicio: "peso_reps",
      orden: 1,
      series: [
        {
          id: ID.s1,
          numero: 1,
          tipoSerie: "normal",
          pesoKg: 60,
          reps: 8,
          completada: true,
          completadaEn: "2026-12-01T18:10:00.000Z",
        },
      ],
    },
  ],
});

const errores = (entrada: unknown) => {
  const r = entrenamientoSyncSchema.safeParse(entrada);
  return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
};

describe("Requirement: Sincronización idempotente — forma del pedido (C-14, D3)", () => {
  it("un entrenamiento terminado válido pasa, con valores por defecto", () => {
    const r = entrenamientoSyncSchema.parse(base());
    expect(r.visibleEntrenador).toBe(false);
    expect(r.borrado).toBe(false);
    expect(r.notas).toBeNull();
    expect(r.rutinaId).toBeNull();
    expect(r.pesoCorporalKg).toBeNull();
    expect(r.ejercicios[0]?.series[0]?.borrada).toBe(false);
    expect(r.ejercicios[0]?.series[0]?.rpe).toBeNull();
  });

  it("una sesión en curso no tiene fin", () => {
    expect(errores({ ...base(), fin: null })).toEqual([]);
  });

  it("fin anterior al inicio: rechazado", () => {
    expect(errores({ ...base(), fin: "2026-12-01T17:00:00.000Z" })).toContain("fin");
  });

  it("título vacío o versión no positiva: rechazados", () => {
    expect(errores({ ...base(), titulo: "  " })).toContain("titulo");
    expect(errores({ ...base(), version: 0 })).toContain("version");
  });
});

describe("Requirement: Series válidas según el tipo de ejercicio", () => {
  it("duración en un ejercicio de peso y repeticiones: rechazada", () => {
    const e = base();
    e.ejercicios[0]!.series[0]!.duracionS = 30;
    expect(errores(e)).toContain("ejercicios.0.series.0.duracionS");
  });

  it("serie de plancha con 45 segundos: aceptada", () => {
    const e = base();
    e.ejercicios = [
      {
        id: ID.ej2,
        ejercicioId: ID.plancha,
        tipoEjercicio: "duracion",
        orden: 1,
        series: [{ id: ID.s1, numero: 1, tipoSerie: "normal", duracionS: 45, completada: false }],
      },
    ];
    expect(errores(e)).toEqual([]);
  });

  it("RPE y RIR juntos: rechazados", () => {
    const e = base();
    e.ejercicios[0]!.series[0]!.rpe = 8;
    e.ejercicios[0]!.series[0]!.rir = 2;
    expect(errores(e)).toContain("ejercicios.0.series.0.rir");
  });

  it("RPE fuera de los pasos de 0,5: rechazado", () => {
    const e = base();
    e.ejercicios[0]!.series[0]!.rpe = 7.3;
    expect(errores(e)).toContain("ejercicios.0.series.0.rpe");
  });

  it("serie completada sin hora: rechazada", () => {
    const e = base();
    e.ejercicios[0]!.series[0]!.completadaEn = null;
    expect(errores(e)).toContain("ejercicios.0.series.0.completadaEn");
  });

  it("peso fuera de rango: rechazado", () => {
    const e = base();
    e.ejercicios[0]!.series[0]!.pesoKg = 1001;
    expect(errores(e)).toContain("ejercicios.0.series.0.pesoKg");
  });
});

describe("Requirement: Ejercicios permitidos — límites", () => {
  it(`hasta ${MAX_SERIES_EJERCICIO} series por ejercicio`, () => {
    const e = base();
    const serie = e.ejercicios[0]!.series[0]!;
    e.ejercicios[0]!.series = Array.from({ length: MAX_SERIES_EJERCICIO + 1 }, (_, i) => ({
      ...serie,
      id: serieId(i),
      numero: i + 1,
    }));
    expect(errores(e)).toContain("ejercicios.0.series");
  });

  it(`hasta ${MAX_EJERCICIOS_ENTRENAMIENTO} ejercicios`, () => {
    const e = base();
    const ej = e.ejercicios[0]!;
    e.ejercicios = Array.from({ length: MAX_EJERCICIOS_ENTRENAMIENTO + 1 }, (_, i) => ({
      ...ej,
      id: serieId(i),
      orden: i + 1,
      series: [],
    }));
    expect(errores(e)).toContain("ejercicios");
  });

  it("orden repetido entre ejercicios: rechazado", () => {
    const e = base();
    e.ejercicios.push({ ...e.ejercicios[0]!, id: ID.ej2, series: [] });
    expect(errores(e)).toContain("ejercicios.1.orden");
  });
});
