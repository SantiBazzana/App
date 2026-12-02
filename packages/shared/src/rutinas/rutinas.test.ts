import { describe, expect, it } from "vitest";
import { camposConError } from "../validacion/errores";
import {
  ejercicioDeRutinaSchema,
  ejerciciosParaGuardar,
  MAX_EJERCICIOS_RUTINA,
  rutinaSchema,
} from "../validacion/rutina";
import {
  agruparConSiguiente,
  moverEjercicio,
  normalizarSuperseries,
  quitarDeSuperserie,
  segmentosDeRutina,
} from "./superseries";
import { formatearDuracion, resumenDeEjercicios, resumenObjetivos } from "./resumen";
import { PROPIETARIOS_RUTINA } from "../dominio/enums";
import { etiquetas } from "../dominio/etiquetas.es-AR";

const EJ = "f1000000-0000-4000-8000-000000000001";
const EJ2 = "f1000000-0000-4000-8000-000000000008";

describe("Requirement: Objetivos de un ejercicio de la rutina (C-12 D5)", () => {
  it("Acepta un rango ordenado y completa lo que falta con null", () => {
    const r = ejercicioDeRutinaSchema.parse({ ejercicioId: EJ, seriesObjetivo: 4, repsMin: 8, repsMax: 12, notas: "  " });
    expect(r).toMatchObject({ ejercicioId: EJ, seriesObjetivo: 4, repsMin: 8, repsMax: 12, repsObjetivo: null, notas: null });
  });

  it("Rechaza un rango invertido, marcando el máximo", () => {
    const r = ejercicioDeRutinaSchema.safeParse({ ejercicioId: EJ, repsMin: 12, repsMax: 8 });
    expect(camposConError(r)).toEqual(["repsMax"]);
  });

  it("Rechaza un rango incompleto", () => {
    expect(camposConError(ejercicioDeRutinaSchema.safeParse({ ejercicioId: EJ, repsMin: 8 }))).toEqual(["repsMax"]);
  });

  it("Repeticiones fijas o rango, no las dos", () => {
    const r = ejercicioDeRutinaSchema.safeParse({ ejercicioId: EJ, repsObjetivo: 10, repsMin: 8, repsMax: 12 });
    expect(camposConError(r)).toEqual(["repsObjetivo"]);
  });

  it("Respeta los límites de la base", () => {
    const fuera = ejercicioDeRutinaSchema.safeParse({
      ejercicioId: EJ,
      seriesObjetivo: 21,
      descansoS: 3601,
      pesoObjetivoKg: 1000.5,
      notas: "x".repeat(501),
    });
    expect(camposConError(fuera).sort()).toEqual(["descansoS", "notas", "pesoObjetivoKg", "seriesObjetivo"]);
    const borde = ejercicioDeRutinaSchema.safeParse({ ejercicioId: EJ, seriesObjetivo: 20, descansoS: 0, pesoObjetivoKg: 0 });
    expect(borde.success).toBe(true);
  });
});

describe("Requirement: Rutina completa", () => {
  it("Recorta el nombre y deja las notas vacías en null", () => {
    const r = rutinaSchema.parse({ nombre: "  Torso  ", notas: "   ", ejercicios: [{ ejercicioId: EJ }] });
    expect(r.nombre).toBe("Torso");
    expect(r.notas).toBeNull();
  });

  it("El nombre es obligatorio y de hasta 80 caracteres", () => {
    expect(camposConError(rutinaSchema.safeParse({ nombre: "  ", ejercicios: [] }))).toEqual(["nombre"]);
    expect(camposConError(rutinaSchema.safeParse({ nombre: "x".repeat(81), ejercicios: [] }))).toEqual(["nombre"]);
  });

  it("Hasta 50 ejercicios", () => {
    const ejercicios = (n: number) => Array.from({ length: n }, () => ({ ejercicioId: EJ }));
    expect(MAX_EJERCICIOS_RUTINA).toBe(50);
    expect(rutinaSchema.safeParse({ nombre: "A", ejercicios: ejercicios(50) }).success).toBe(true);
    expect(camposConError(rutinaSchema.safeParse({ nombre: "A", ejercicios: ejercicios(51) }))).toEqual(["ejercicios"]);
  });

  it("Arma la lista para guardar_rutina, en el orden de la rutina", () => {
    const r = rutinaSchema.parse({
      nombre: "A",
      ejercicios: [
        { ejercicioId: EJ2, grupoSuperserie: 1, seriesObjetivo: 3, repsObjetivo: 10 },
        { ejercicioId: EJ, grupoSuperserie: 1, pesoObjetivoKg: 60, descansoS: 90 },
      ],
    });
    expect(ejerciciosParaGuardar(r.ejercicios)).toEqual([
      expect.objectContaining({ ejercicio_id: EJ2, grupo_superserie: 1, series_objetivo: 3, reps_objetivo: 10, peso_objetivo_kg: null }),
      expect.objectContaining({ ejercicio_id: EJ, grupo_superserie: 1, peso_objetivo_kg: 60, descanso_s: 90, notas: null }),
    ]);
  });
});

type Item = { id: string; grupoSuperserie: number | null };
const lista = (...grupos: (number | null)[]): Item[] =>
  grupos.map((grupoSuperserie, i) => ({ id: String.fromCharCode(97 + i), grupoSuperserie }));
const grupos = (items: Item[]) => items.map((i) => i.grupoSuperserie);
const ids = (items: Item[]) => items.map((i) => i.id).join("");

describe("Requirement: Superseries (D7)", () => {
  it("Agrupar con el siguiente crea un grupo nuevo", () => {
    expect(grupos(agruparConSiguiente(lista(null, null, null), 1))).toEqual([null, 1, 1]);
  });

  it("Si el siguiente ya está en un grupo, se suma a ese grupo", () => {
    expect(grupos(agruparConSiguiente(lista(null, 1, 1), 0))).toEqual([1, 1, 1]);
  });

  it("El último no tiene siguiente: no cambia", () => {
    expect(grupos(agruparConSiguiente(lista(null, null), 1))).toEqual([null, null]);
  });

  it("Quitar de un grupo de dos deshace el grupo", () => {
    expect(grupos(quitarDeSuperserie(lista(1, 1, null), 0))).toEqual([null, null, null]);
  });

  it("Quitar de un circuito deja a los demás juntos", () => {
    expect(grupos(quitarDeSuperserie(lista(1, 1, 1), 2))).toEqual([1, 1, null]);
  });

  it("Renumera los grupos en el orden de la lista", () => {
    expect(grupos(normalizarSuperseries(lista(7, 7, null, 3, 3)))).toEqual([1, 1, null, 2, 2]);
  });

  it("Mover arriba y abajo", () => {
    expect(ids(moverEjercicio(lista(null, null, null), 2, 1))).toBe("acb");
    expect(ids(moverEjercicio(lista(null, null, null), 0, 1))).toBe("bac");
    expect(ids(moverEjercicio(lista(null, null), 0, -1))).toBe("ab");
    expect(ids(moverEjercicio(lista(null, null), 1, 2))).toBe("ab");
  });

  it("Si al reordenar queda separado de su grupo, sale del grupo", () => {
    const movida = moverEjercicio(lista(1, 1, 1, null), 0, 3);
    expect(ids(movida)).toBe("bcda");
    expect(grupos(movida)).toEqual([1, 1, null, null]);
  });

  it("Segmentos para dibujar: superserie con 2, circuito con 3 o más", () => {
    expect(segmentosDeRutina(lista(null, 1, 1, 2, 2, 2))).toEqual([
      { tipo: "suelto", indices: [0] },
      { tipo: "superserie", indices: [1, 2] },
      { tipo: "circuito", indices: [3, 4, 5] },
    ]);
  });
});

describe("Requirement: Resumen de objetivos en la unidad del socio", () => {
  it("Series, rango, peso y descanso en kg", () => {
    expect(
      resumenObjetivos({ seriesObjetivo: 4, repsMin: 8, repsMax: 12, pesoObjetivoKg: 60, descansoS: 90 }, "peso_reps", "kg"),
    ).toBe("4 series · 8–12 reps · 60 kg · descanso 1:30");
  });

  it("El peso se muestra en lb con un decimal", () => {
    expect(resumenObjetivos({ seriesObjetivo: 1, repsObjetivo: 5, pesoObjetivoKg: 60 }, "peso_reps", "lb")).toBe(
      "1 serie · 5 reps · 132,3 lb",
    );
  });

  it("Lastre, asistencia y sin descanso", () => {
    expect(resumenObjetivos({ repsObjetivo: 10, pesoObjetivoKg: 5, descansoS: 0 }, "peso_corporal_lastre", "kg")).toBe(
      "10 reps · +5 kg · sin descanso",
    );
    expect(resumenObjetivos({ repsObjetivo: 8, pesoObjetivoKg: 12.5 }, "peso_corporal_asistido", "kg")).toBe(
      "8 reps · −12,5 kg",
    );
  });

  it("Duración y distancia, y solo los campos del tipo", () => {
    expect(resumenObjetivos({ seriesObjetivo: 2, duracionObjetivoS: 30, repsObjetivo: 9 }, "duracion", "kg")).toBe(
      "2 series · 0:30",
    );
    expect(resumenObjetivos({ distanciaObjetivoM: 2500, duracionObjetivoS: 900 }, "distancia_duracion", "kg")).toBe(
      "2,5 km · 15:00",
    );
    expect(resumenObjetivos({ distanciaObjetivoM: 400 }, "peso_distancia", "kg")).toBe("400 m");
  });

  it("Sin objetivos, vacío", () => {
    expect(resumenObjetivos({}, "peso_reps", "kg")).toBe("");
  });

  it("Duraciones", () => {
    expect(formatearDuracion(5)).toBe("0:05");
    expect(formatearDuracion(120)).toBe("2:00");
    expect(formatearDuracion(3725)).toBe("1:02:05");
  });

  it("Etiquetas del origen y de los grupos", () => {
    expect(Object.keys(etiquetas.propietarioRutina)).toEqual([...PROPIETARIOS_RUTINA]);
    expect(etiquetas.propietarioRutina.plataforma).toBe("General");
    expect(etiquetas.grupoRutina).toEqual({ superserie: "Superserie", circuito: "Circuito" });
  });

  it("Resumen de los ejercicios de una rutina", () => {
    expect(resumenDeEjercicios(["Press de banca", "Jalón al pecho"], 4)).toBe("Press de banca, Jalón al pecho y 2 más");
    expect(resumenDeEjercicios(["Press de banca", "Jalón al pecho"], 3)).toBe("Press de banca, Jalón al pecho y 1 más");
    expect(resumenDeEjercicios(["Sentadilla"], 1)).toBe("Sentadilla");
    expect(resumenDeEjercicios([], 0)).toBe("Sin ejercicios");
  });
});
