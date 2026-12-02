import { z } from "zod";

// Ids estables en español snake_case, iguales a los enums de la base (DD-06, 04_modelo_de_datos.md).
// Las etiquetas visibles viven en ./etiquetas.es-AR.ts (regla dura 10).

/** RN-EJ-02 */
export const EQUIPAMIENTOS = [
  "ninguno",
  "banda_resistencia",
  "banda_suspension",
  "barra",
  "disco",
  "mancuerna",
  "maquina",
  "maquina_smith",
  "polea",
  "pesa_rusa",
  "cardio",
  "otro",
] as const;
export type Equipamiento = (typeof EQUIPAMIENTOS)[number];
export const equipamientoSchema = z.enum(EQUIPAMIENTOS);

/** RN-EJ-02 */
export const MUSCULOS = [
  "abdominales",
  "abductores",
  "aductores",
  "antebrazos",
  "biceps",
  "cardio",
  "cuadriceps",
  "cuello",
  "dorsales",
  "espalda_superior",
  "espalda_baja",
  "gemelos",
  "gluteos",
  "hombros",
  "isquiotibiales",
  "pecho",
  "trapecios",
  "triceps",
  "cuerpo_completo",
] as const;
export type Musculo = (typeof MUSCULOS)[number];
export const musculoSchema = z.enum(MUSCULOS);

/** RN-EJ-03 */
export const TIPOS_EJERCICIO = [
  "peso_reps",
  "reps_peso_corporal",
  "peso_corporal_lastre",
  "peso_corporal_asistido",
  "duracion",
  "duracion_peso",
  "distancia_duracion",
  "peso_distancia",
] as const;
export type TipoEjercicio = (typeof TIPOS_EJERCICIO)[number];
export const tipoEjercicioSchema = z.enum(TIPOS_EJERCICIO);

export type CampoSerie = "pesoKg" | "reps" | "duracionS" | "distanciaM";

/**
 * Campos que registra cada tipo de ejercicio (RN-EJ-03). En los tipos con peso corporal,
 * `pesoKg` es el lastre (peso_corporal_lastre) o la asistencia (peso_corporal_asistido).
 */
export const CAMPOS_POR_TIPO_EJERCICIO = {
  peso_reps: ["pesoKg", "reps"],
  reps_peso_corporal: ["reps"],
  peso_corporal_lastre: ["reps", "pesoKg"],
  peso_corporal_asistido: ["reps", "pesoKg"],
  duracion: ["duracionS"],
  duracion_peso: ["pesoKg", "duracionS"],
  distancia_duracion: ["distanciaM", "duracionS"],
  peso_distancia: ["pesoKg", "distanciaM"],
} as const satisfies Record<TipoEjercicio, readonly CampoSerie[]>;

/** RN-EN-05 */
export const TIPOS_SERIE = ["calentamiento", "normal", "fallo", "drop"] as const;
export type TipoSerie = (typeof TIPOS_SERIE)[number];
export const tipoSerieSchema = z.enum(TIPOS_SERIE);

/**
 * RN-PR-01 y C-14 (D7): tipos de récord personal. `mayor_duracion` se suma a los de la KB (por ejemplo,
 * la plancha más larga). `menor_tiempo` existe pero no se calcula en Fase 1.
 */
export const TIPOS_RECORD = [
  "mayor_peso",
  "mejor_1rm",
  "mayor_volumen_serie",
  "mas_reps",
  "mayor_distancia",
  "menor_tiempo",
  "mayor_duracion",
] as const;
export type TipoRecord = (typeof TIPOS_RECORD)[number];
export const tipoRecordSchema = z.enum(TIPOS_RECORD);

/** C-12: dueño de una rutina (plantillas generales, del gimnasio, del entrenador y rutinas del socio). */
export const PROPIETARIOS_RUTINA = ["socio", "entrenador", "gimnasio", "plataforma"] as const;
export type PropietarioRutina = (typeof PROPIETARIOS_RUTINA)[number];
export const propietarioRutinaSchema = z.enum(PROPIETARIOS_RUTINA);

/** DD-12: roles por cadena. `jefe_admin` = Jefe de Administradores; `admin_sede` = administrador de sede. */
export const ROLES = ["socio", "entrenador", "admin_sede", "jefe_admin", "profesional"] as const;
export type Rol = (typeof ROLES)[number];
export const rolSchema = z.enum(ROLES);

/** RN-CO-01 */
export const TIPOS_CONSENTIMIENTO = [
  "registro_nutricional",
  "fotos_ia",
  "compartir_entrenador",
  "compartir_profesional",
  "terminos",
  "privacidad",
  "autorizacion_tutor",
] as const;
export type TipoConsentimiento = (typeof TIPOS_CONSENTIMIENTO)[number];
export const tipoConsentimientoSchema = z.enum(TIPOS_CONSENTIMIENTO);

/** RN-NU-04 */
export const MOMENTOS_COMIDA = ["desayuno", "almuerzo", "merienda", "cena", "colacion"] as const;
export type MomentoComida = (typeof MOMENTOS_COMIDA)[number];
export const momentoComidaSchema = z.enum(MOMENTOS_COMIDA);

export const OBJETIVOS = ["bajar_grasa", "mantener", "ganar_musculo"] as const;
export type Objetivo = (typeof OBJETIVOS)[number];
export const objetivoSchema = z.enum(OBJETIVOS);

export const NIVELES_ACTIVIDAD = [
  "sedentario",
  "ligero",
  "moderado",
  "intenso",
  "muy_intenso",
] as const;
export type NivelActividad = (typeof NIVELES_ACTIVIDAD)[number];
export const nivelActividadSchema = z.enum(NIVELES_ACTIVIDAD);

/** PA-08: "otro" incluye "prefiero no decirlo". */
export const SEXOS = ["femenino", "masculino", "otro"] as const;
export type Sexo = (typeof SEXOS)[number];
export const sexoSchema = z.enum(SEXOS);

export const UNIDADES_PESO = ["kg", "lb"] as const;
export type UnidadPeso = (typeof UNIDADES_PESO)[number];
export const unidadPesoSchema = z.enum(UNIDADES_PESO);
