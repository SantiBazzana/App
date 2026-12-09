import { describe, expect, it } from "vitest";
import { EQUIPAMIENTOS, MUSCULOS, TIPOS_EJERCICIO, type Equipamiento, type Musculo, type TipoEjercicio } from "../dominio/enums";
import {
  ejercicioGlobalSchema,
  MINIMO_EJERCICIOS_BIBLIOTECA,
  plantillaGeneralSchema,
  revisarBiblioteca,
  type EjercicioGlobal,
  type PlantillaGeneral,
} from "./biblioteca";

const ejercicio = (n: number, cambios: Partial<EjercicioGlobal> = {}): EjercicioGlobal => ({
  clave: `ejercicio-${n}`,
  nombre: `Ejercicio ${n}`,
  equipamiento: "barra",
  musculoPrimario: "pecho",
  musculosSecundarios: [],
  tipo: "peso_reps",
  instrucciones: "Acostate en el banco y empujá la barra.",
  erroresComunes: "Rebotar la barra en el pecho.",
  ...cambios,
});

/** Biblioteca mínima que pasa la revisión: cubre músculos, equipamientos y tipos y llega al mínimo. */
function bibliotecaValida(): EjercicioGlobal[] {
  const lista: EjercicioGlobal[] = [];
  const n = Math.max(MUSCULOS.length, EQUIPAMIENTOS.length, TIPOS_EJERCICIO.length);
  for (let i = 0; i < MINIMO_EJERCICIOS_BIBLIOTECA; i += 1) {
    const indice = i % n;
    lista.push(
      ejercicio(i, {
        musculoPrimario: MUSCULOS[indice % MUSCULOS.length] as Musculo,
        equipamiento: EQUIPAMIENTOS[indice % EQUIPAMIENTOS.length] as Equipamiento,
        tipo: TIPOS_EJERCICIO[indice % TIPOS_EJERCICIO.length] as TipoEjercicio,
      }),
    );
  }
  return lista;
}

const plantilla = (cambios: Partial<PlantillaGeneral> = {}): PlantillaGeneral => ({
  clave: "torso-pierna-torso",
  nombre: "Torso/Pierna · Torso",
  notas: "Día de torso.",
  orden: 1,
  ejercicios: [{ clave: "ejercicio-0", orden: 1, seriesObjetivo: 3, repsMin: 8, repsMax: 12, descansoS: 90 }],
  ...cambios,
});

describe("ejercicioGlobalSchema", () => {
  it("acepta un ejercicio completo", () => {
    expect(ejercicioGlobalSchema.safeParse(ejercicio(1)).success).toBe(true);
  });

  it("rechaza una clave con mayúsculas, acentos o espacios", () => {
    for (const clave of ["Press-de-banca", "jalón-al-pecho", "press de banca", "-press", "press--banca"]) {
      expect(ejercicioGlobalSchema.safeParse(ejercicio(1, { clave })).success).toBe(false);
    }
  });

  it("exige instrucciones y errores comunes", () => {
    expect(ejercicioGlobalSchema.safeParse(ejercicio(1, { instrucciones: "  " })).success).toBe(false);
    const sinErrores: Partial<EjercicioGlobal> = { ...ejercicio(1) };
    delete sinErrores.erroresComunes;
    expect(ejercicioGlobalSchema.safeParse(sinErrores).success).toBe(false);
  });

  it("mantiene las reglas del ejercicio personalizado (secundario igual al primario)", () => {
    expect(ejercicioGlobalSchema.safeParse(ejercicio(1, { musculosSecundarios: ["pecho"] })).success).toBe(false);
  });

  it("rechaza campos de más", () => {
    expect(ejercicioGlobalSchema.safeParse({ ...ejercicio(1), mediaPath: "x.jpg" }).success).toBe(false);
  });
});

describe("plantillaGeneralSchema", () => {
  it("acepta una plantilla con rango de repeticiones", () => {
    expect(plantillaGeneralSchema.safeParse(plantilla()).success).toBe(true);
  });

  it("rechaza repeticiones fijas y rango a la vez", () => {
    const p = plantilla({ ejercicios: [{ clave: "ejercicio-0", orden: 1, repsObjetivo: 10, repsMin: 8, repsMax: 12 }] });
    expect(plantillaGeneralSchema.safeParse(p).success).toBe(false);
  });

  it("rechaza un rango incompleto o al revés", () => {
    expect(plantillaGeneralSchema.safeParse(plantilla({ ejercicios: [{ clave: "ejercicio-0", orden: 1, repsMin: 8 }] })).success).toBe(false);
    expect(
      plantillaGeneralSchema.safeParse(plantilla({ ejercicios: [{ clave: "ejercicio-0", orden: 1, repsMin: 12, repsMax: 8 }] })).success,
    ).toBe(false);
  });

  it("rechaza objetivos fuera de los rangos de la base", () => {
    expect(
      plantillaGeneralSchema.safeParse(plantilla({ ejercicios: [{ clave: "ejercicio-0", orden: 1, seriesObjetivo: 21, repsObjetivo: 5 }] })).success,
    ).toBe(false);
    expect(
      plantillaGeneralSchema.safeParse(plantilla({ ejercicios: [{ clave: "ejercicio-0", orden: 1, descansoS: 3601, repsObjetivo: 5 }] })).success,
    ).toBe(false);
  });

  it("rechaza una plantilla sin ejercicios o con una clave inválida", () => {
    expect(plantillaGeneralSchema.safeParse(plantilla({ ejercicios: [] })).success).toBe(false);
    expect(plantillaGeneralSchema.safeParse(plantilla({ clave: "Torso Pierna" })).success).toBe(false);
  });
});

describe("revisarBiblioteca", () => {
  it("no encuentra problemas en una biblioteca completa", () => {
    expect(revisarBiblioteca(bibliotecaValida(), [plantilla()])).toEqual([]);
  });

  it("avisa si hay menos ejercicios que el mínimo", () => {
    const problemas = revisarBiblioteca(bibliotecaValida().slice(0, 299), []);
    expect(problemas).toContainEqual(expect.objectContaining({ codigo: "POCOS_EJERCICIOS" }));
  });

  it("avisa la clave repetida", () => {
    const lista = bibliotecaValida();
    lista.push(ejercicio(1000, { clave: "ejercicio-3" }));
    expect(revisarBiblioteca(lista, [])).toContainEqual({ codigo: "CLAVE_REPETIDA", clave: "ejercicio-3" });
  });

  it("avisa el nombre repetido sin distinguir acentos ni mayúsculas", () => {
    const lista = bibliotecaValida();
    lista.push(ejercicio(1000, { clave: "jalon-uno", nombre: "Jalón al pecho en polea" }));
    lista.push(ejercicio(1001, { clave: "jalon-dos", nombre: "jalon al  PECHO en polea" }));
    expect(revisarBiblioteca(lista, [])).toContainEqual({ codigo: "NOMBRE_REPETIDO", clave: "jalon-dos", detalle: "jalon-uno" });
  });

  it("avisa el músculo, el equipamiento y el tipo que faltan", () => {
    const lista = bibliotecaValida().map((e) =>
      e.musculoPrimario === "cuello" ? { ...e, musculoPrimario: "pecho" as const, musculosSecundarios: [] } : e,
    );
    const sinSmith = lista.map((e) => (e.equipamiento === "maquina_smith" ? { ...e, equipamiento: "barra" as const } : e));
    const sinTipo = sinSmith.map((e) => (e.tipo === "peso_distancia" ? { ...e, tipo: "peso_reps" as const } : e));
    const problemas = revisarBiblioteca(sinTipo, []);
    expect(problemas).toContainEqual({ codigo: "FALTA_MUSCULO", clave: "cuello" });
    expect(problemas).toContainEqual({ codigo: "FALTA_EQUIPAMIENTO", clave: "maquina_smith" });
    expect(problemas).toContainEqual({ codigo: "FALTA_TIPO", clave: "peso_distancia" });
  });

  it("avisa el ejercicio inválido con su clave", () => {
    const lista = bibliotecaValida();
    lista.push(ejercicio(1000, { instrucciones: "" }));
    expect(revisarBiblioteca(lista, [])).toContainEqual(expect.objectContaining({ codigo: "EJERCICIO_INVALIDO", clave: "ejercicio-1000" }));
  });

  it("avisa la plantilla repetida o inválida", () => {
    const problemas = revisarBiblioteca(bibliotecaValida(), [plantilla(), plantilla(), plantilla({ clave: "mala", ejercicios: [] })]);
    expect(problemas).toContainEqual({ codigo: "PLANTILLA_REPETIDA", clave: "torso-pierna-torso" });
    expect(problemas).toContainEqual(expect.objectContaining({ codigo: "PLANTILLA_INVALIDA", clave: "mala" }));
  });

  it("avisa el ejercicio de plantilla que no está en la biblioteca", () => {
    const p = plantilla({ ejercicios: [{ clave: "no-existe", orden: 1, repsObjetivo: 10 }] });
    expect(revisarBiblioteca(bibliotecaValida(), [p])).toContainEqual({
      codigo: "EJERCICIO_DE_PLANTILLA_INEXISTENTE",
      clave: "torso-pierna-torso",
      detalle: "no-existe",
    });
  });

  it("avisa objetivos que no corresponden al tipo del ejercicio", () => {
    const lista = bibliotecaValida();
    lista.push(ejercicio(1000, { clave: "plancha", nombre: "Plancha", tipo: "duracion" }));
    lista.push(ejercicio(1001, { clave: "cinta", nombre: "Cinta", tipo: "distancia_duracion" }));
    const conReps = plantilla({ ejercicios: [{ clave: "plancha", orden: 1, repsObjetivo: 10 }] });
    const sinObjetivo = plantilla({ clave: "otra", ejercicios: [{ clave: "cinta", orden: 1, seriesObjetivo: 1 }] });
    const problemas = revisarBiblioteca(lista, [conReps, sinObjetivo]);
    expect(problemas).toContainEqual({ codigo: "OBJETIVO_DISTINTO_AL_TIPO", clave: "torso-pierna-torso", detalle: "plancha" });
    expect(problemas).toContainEqual({ codigo: "OBJETIVO_DISTINTO_AL_TIPO", clave: "otra", detalle: "cinta" });
  });

  it("acepta duración para un ejercicio de duración y distancia para uno de distancia", () => {
    const lista = bibliotecaValida();
    lista.push(ejercicio(1000, { clave: "plancha", nombre: "Plancha", tipo: "duracion" }));
    lista.push(ejercicio(1001, { clave: "granjero", nombre: "Granjero", tipo: "peso_distancia" }));
    const p = plantilla({
      ejercicios: [
        { clave: "plancha", orden: 1, duracionObjetivoS: 45 },
        { clave: "granjero", orden: 2, distanciaObjetivoM: 40 },
      ],
    });
    expect(revisarBiblioteca(lista, [p])).toEqual([]);
  });
});
