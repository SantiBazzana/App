import { describe, expect, it } from "vitest";
import {
  grillaDeHorarios,
  metricasSchema,
  porcentaje,
  porSocio,
  resumenDeLaSemanaPasada,
  socioEnRiesgoSchema,
  umbralSchema,
} from "./index";

const semana = (lunes: string, socios: number, activos: number, entrenamientos: number) => ({
  lunes,
  socios,
  activos,
  entrenamientos,
});

const respuesta = {
  hoy: "2026-12-12",
  socios: 6,
  suficientes: true,
  enRiesgo: 2,
  umbral: 10,
  semanas: [semana("2026-11-30", 6, 3, 4)],
  horarios: [{ dia: 1, franja: 18, entrenamientos: 3 }],
  semanasDeHorarios: 1,
  retencion: [{ dias: 30, grupo: 4, retenidos: null }],
};

describe("lo que devuelven las RPC", () => {
  it("acepta la respuesta de métricas", () => {
    expect(metricasSchema.parse(respuesta)).toEqual(respuesta);
  });

  it("descarta lo que no está en el contrato", () => {
    expect(metricasSchema.parse({ ...respuesta, nombres: ["Ana"] })).not.toHaveProperty("nombres");
  });

  it("rechaza una respuesta incompleta", () => {
    expect(metricasSchema.safeParse({ ...respuesta, semanas: undefined }).success).toBe(false);
  });

  it("acepta un socio en riesgo que nunca entrenó", () => {
    const fila = {
      membresia_id: "e4200000-0000-4000-8000-000000000001",
      nombre: "Bautista",
      apellido: "Sol",
      email: "bautista.sol@ejemplo.test",
      sedes: [{ id: "e4200000-0000-4000-8000-0000000000a1", nombre: "Norte" }],
      alta: "2026-11-16",
      ultimo_entrenamiento: null,
      dias_sin_entrenar: 26,
      total: 37,
    };
    expect(socioEnRiesgoSchema.parse(fila)).toEqual(fila);
  });
});

describe("umbral de riesgo", () => {
  it.each(["5", "60", " 14 "])("acepta %s", (v) => {
    expect(umbralSchema.parse(v)).toBe(Number(v));
  });

  it.each(["4", "61", "10,5", "10.5", "", "   ", "diez"])("rechaza %j", (v) => {
    expect(umbralSchema.safeParse(v).success).toBe(false);
  });
});

describe("cuentas", () => {
  it("porcentaje redondeado, sin total no hay porcentaje", () => {
    expect(porcentaje(184, 412)).toBe(45);
    expect(porcentaje(0, 0)).toBeNull();
  });

  it("entrenamientos por socio activo con un decimal", () => {
    expect(porSocio(478, 184)).toBe(2.6);
    expect(porSocio(0, 0)).toBeNull();
  });

  it("la semana pasada es la anterior a la actual, con la diferencia contra la de antes", () => {
    const semanas = [semana("2026-11-23", 400, 171, 437), semana("2026-11-30", 412, 184, 478), semana("2026-12-07", 412, 139, 312)];
    expect(resumenDeLaSemanaPasada(semanas)).toEqual({
      socios: 412,
      activos: 184,
      entrenamientos: 478,
      porcentajeActivos: 45,
      entrenamientosPorSocio: 2.6,
      diferenciaActivos: 13,
      diferenciaEntrenamientos: 41,
    });
  });

  it("con una sola semana completa no hay diferencia", () => {
    const resumen = resumenDeLaSemanaPasada([semana("2026-11-30", 6, 3, 4), semana("2026-12-07", 6, 1, 1)]);
    expect(resumen).toMatchObject({ activos: 3, diferenciaActivos: null, diferenciaEntrenamientos: null });
  });

  it("sin semanas completas no hay resumen", () => {
    expect(resumenDeLaSemanaPasada([semana("2026-12-07", 6, 0, 0)])).toBeNull();
  });
});

describe("horarios", () => {
  const horarios = [
    { dia: 1, franja: 18, entrenamientos: 100 },
    { dia: 2, franja: 18, entrenamientos: 90 },
    { dia: 6, franja: 10, entrenamientos: 36 },
  ];

  it("promedia por semana y arma las franjas de 6 a 22", () => {
    const grilla = grillaDeHorarios(horarios, 4);
    expect(grilla?.filas.map((f) => f.franja)).toEqual([6, 8, 10, 12, 14, 16, 18, 20, 22]);
    expect(grilla?.filas.find((f) => f.franja === 18)?.celdas.map((c) => c.promedio)).toEqual([25, 23, 0, 0, 0, 0, 0]);
  });

  it("señala el horario más usado y gradúa el calor contra él", () => {
    const grilla = grillaDeHorarios(horarios, 4);
    expect(grilla?.pico).toEqual({ dia: 1, franja: 18 });
    const nivel = (franja: number, dia: number) => grilla?.filas.find((f) => f.franja === franja)?.celdas[dia - 1]?.nivel;
    expect([nivel(18, 1), nivel(18, 2), nivel(10, 6), nivel(6, 1)]).toEqual([4, 4, 2, 0]);
  });

  it("un promedio que redondea a cero igual se distingue de nada", () => {
    const grilla = grillaDeHorarios([...horarios, { dia: 7, franja: 8, entrenamientos: 1 }], 4);
    expect(grilla?.filas.find((f) => f.franja === 8)?.celdas[6]).toEqual({ dia: 7, promedio: 0, nivel: 1 });
  });

  it("muestra antes de las 6 solo si hubo entrenamientos", () => {
    const grilla = grillaDeHorarios([{ dia: 3, franja: 4, entrenamientos: 2 }], 1);
    expect(grilla?.filas[0]?.franja).toBe(4);
  });

  it("sin semanas completas o sin entrenamientos no hay grilla", () => {
    expect(grillaDeHorarios(horarios, 0)).toBeNull();
    expect(grillaDeHorarios([], 12)).toBeNull();
  });
});
