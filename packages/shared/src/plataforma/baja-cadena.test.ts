import { describe, expect, it } from "vitest";
import {
  avanceBorradoSchema,
  borrableDesde,
  DIAS_ANTES_DE_BORRAR_CADENA,
  diasParaBorrar,
  porcentajeBorrado,
  resumenBorradoSchema,
} from "./baja-cadena";

const BAJA = new Date("2026-12-16T15:00:00Z");

describe("plazo antes de borrar una cadena (C-54)", () => {
  it("es de 30 días", () => {
    expect(DIAS_ANTES_DE_BORRAR_CADENA).toBe(30);
    expect(borrableDesde(BAJA).toISOString()).toBe("2027-01-15T15:00:00.000Z");
  });

  it("cuenta los días que faltan hacia arriba y nunca baja de cero", () => {
    expect(diasParaBorrar(BAJA, BAJA)).toBe(30);
    expect(diasParaBorrar(BAJA, new Date("2027-01-14T16:00:00Z"))).toBe(1);
    expect(diasParaBorrar(BAJA, new Date("2027-01-15T15:00:00Z"))).toBe(0);
    expect(diasParaBorrar(BAJA, new Date("2027-03-01T00:00:00Z"))).toBe(0);
  });
});

describe("avance del borrado (C-54)", () => {
  const avance = {
    etapa: "personas",
    iniciadoEn: "2027-01-15T13:02:00+00:00",
    terminadoEn: null,
    archivosTotal: 100,
    archivosBorrados: 100,
    personasTotal: 126,
    personasHechas: 58,
    cuentasTotal: 118,
    cuentasBorradas: 0,
    ultimoError: null,
  };

  it("valida lo que devuelve la base", () => {
    expect(avanceBorradoSchema.parse(avance)).toEqual(avance);
    expect(avanceBorradoSchema.safeParse({ ...avance, etapa: "otra" }).success).toBe(false);
    expect(resumenBorradoSchema.safeParse({ socios: 1 }).success).toBe(false);
  });

  it("el porcentaje pondera todo lo que hay para borrar y llega a 100 solo al terminar", () => {
    expect(porcentajeBorrado(avanceBorradoSchema.parse(avance))).toBe(46);
    const casi = avanceBorradoSchema.parse({ ...avance, etapa: "cuentas", personasHechas: 126, cuentasBorradas: 118 });
    expect(porcentajeBorrado(casi)).toBe(99);
    expect(porcentajeBorrado({ ...casi, etapa: "terminado" })).toBe(100);
    const vacia = avanceBorradoSchema.parse({ ...avance, archivosTotal: 0, archivosBorrados: 0, personasTotal: 0, personasHechas: 0, cuentasTotal: 0 });
    expect(porcentajeBorrado(vacia)).toBe(0);
  });
});
