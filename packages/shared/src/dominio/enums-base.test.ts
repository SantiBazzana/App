import { describe, expect, it } from "vitest";
import { Constants } from "../database.types";
import {
  EQUIPAMIENTOS,
  METRICAS_LOGRO,
  MUSCULOS,
  PROPIETARIOS_RUTINA,
  ROLES,
  TIPOS_CONSENTIMIENTO,
  TIPOS_DESAFIO,
  TIPOS_EJERCICIO,
  TIPOS_RECORD,
  TIPOS_SERIE,
} from "./enums";

// Los enums de la base (generados con `pnpm db:types`) y los de `enums.ts` tienen que ser
// los mismos ids: si una migración agrega o renombra un valor, este test avisa (C-09, D4).
const base = Constants.public.Enums;

describe("enums de la base alineados con packages/shared", () => {
  it("equipamiento, músculo y tipo de ejercicio coinciden en valores y orden", () => {
    expect(base.equipamiento).toEqual(EQUIPAMIENTOS);
    expect(base.musculo).toEqual(MUSCULOS);
    expect(base.tipo_ejercicio).toEqual(TIPOS_EJERCICIO);
  });

  it("roles y tipos de consentimiento tienen los mismos valores", () => {
    expect([...base.rol_membresia].sort()).toEqual([...ROLES].sort());
    expect([...base.tipo_consentimiento].sort()).toEqual([...TIPOS_CONSENTIMIENTO].sort());
  });

  it("dueños de rutina coinciden en valores y orden (C-12)", () => {
    expect(base.propietario_rutina).toEqual(PROPIETARIOS_RUTINA);
  });

  it("tipos de serie y de récord coinciden en valores y orden (C-14)", () => {
    expect(base.tipo_serie).toEqual(TIPOS_SERIE);
    expect(base.tipo_record).toEqual(TIPOS_RECORD);
  });

  it("tipos de desafío y métricas de logro coinciden en valores y orden (C-41)", () => {
    expect(base.tipo_desafio).toEqual(TIPOS_DESAFIO);
    expect(base.metrica_logro).toEqual(METRICAS_LOGRO);
  });
});
