import { describe, expect, it } from "vitest";
import {
  CAMPOS_POR_TIPO_EJERCICIO,
  EQUIPAMIENTOS,
  MUSCULOS,
  TIPOS_CONSENTIMIENTO,
  TIPOS_EJERCICIO,
  TIPOS_SERIE,
} from "./enums";
import { etiquetas } from "./etiquetas.es-AR";

describe("enums del dominio", () => {
  it("tiene exactamente los 8 tipos de ejercicio de RN-EJ-03", () => {
    expect(TIPOS_EJERCICIO).toEqual([
      "peso_reps",
      "reps_peso_corporal",
      "peso_corporal_lastre",
      "peso_corporal_asistido",
      "duracion",
      "duracion_peso",
      "distancia_duracion",
      "peso_distancia",
    ]);
  });

  it("tiene los 12 equipamientos y los 19 músculos de RN-EJ-02", () => {
    expect(EQUIPAMIENTOS).toHaveLength(12);
    expect(MUSCULOS).toHaveLength(19);
    expect(EQUIPAMIENTOS).toContain("maquina_smith");
    expect(MUSCULOS).toContain("cuerpo_completo");
  });

  it("tiene los 4 tipos de serie y los 7 tipos de consentimiento", () => {
    expect(TIPOS_SERIE).toEqual(["calentamiento", "normal", "fallo", "drop"]);
    expect(TIPOS_CONSENTIMIENTO).toHaveLength(7);
  });

  it("define los campos de cada tipo de ejercicio", () => {
    expect(CAMPOS_POR_TIPO_EJERCICIO.peso_reps).toEqual(["pesoKg", "reps"]);
    expect(CAMPOS_POR_TIPO_EJERCICIO.peso_corporal_asistido).toEqual(["reps", "pesoKg"]);
    expect(CAMPOS_POR_TIPO_EJERCICIO.distancia_duracion).toEqual(["distanciaM", "duracionS"]);
    expect(Object.keys(CAMPOS_POR_TIPO_EJERCICIO)).toEqual([...TIPOS_EJERCICIO]);
  });

  it("cada valor de cada enum tiene etiqueta en español", () => {
    for (const [grupo, valores] of Object.entries(etiquetas)) {
      for (const [id, texto] of Object.entries(valores)) {
        expect(texto, `${grupo}.${id}`).toMatch(/\S/);
      }
    }
    expect(Object.keys(etiquetas.equipamiento)).toEqual([...EQUIPAMIENTOS]);
    expect(Object.keys(etiquetas.musculo)).toEqual([...MUSCULOS]);
    expect(Object.keys(etiquetas.tipoEjercicio)).toEqual([...TIPOS_EJERCICIO]);
  });

  it("cada tipo de ejercicio dice qué se registra en cada serie (RN-EJ-03)", () => {
    expect(Object.keys(etiquetas.registroTipoEjercicio)).toEqual([...TIPOS_EJERCICIO]);
    expect(etiquetas.registroTipoEjercicio.peso_reps).toBe("peso + reps");
    expect(etiquetas.registroTipoEjercicio.reps_peso_corporal).toBe("reps");
    expect(etiquetas.registroTipoEjercicio.distancia_duracion).toBe("distancia + tiempo");
  });
});
