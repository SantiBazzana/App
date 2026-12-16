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
export const ROLES = ["socio", "entrenador", "admin_sede", "jefe_admin", "profesional", "nutricionista"] as const;
export type Rol = (typeof ROLES)[number];
export const rolSchema = z.enum(ROLES);

/** RN-CO-01 */
export const TIPOS_CONSENTIMIENTO = [
  "registro_nutricional",
  "fotos_ia",
  "medidas_corporales",
  "compartir_entrenador",
  "compartir_profesional",
  "compartir_nutricionista",
  "terminos",
  "privacidad",
  "autorizacion_tutor",
  "perfil_social",
] as const;
export type TipoConsentimiento = (typeof TIPOS_CONSENTIMIENTO)[number];
export const tipoConsentimientoSchema = z.enum(TIPOS_CONSENTIMIENTO);

/** RN-NU-04 */
export const MOMENTOS_COMIDA = ["desayuno", "almuerzo", "merienda", "cena", "colacion"] as const;
export type MomentoComida = (typeof MOMENTOS_COMIDA)[number];
export const momentoComidaSchema = z.enum(MOMENTOS_COMIDA);

/** C-20: alimento del catálogo global o personal del socio. */
export const AMBITOS_ALIMENTO = ["global", "personal"] as const;
export type AmbitoAlimento = (typeof AMBITOS_ALIMENTO)[number];
export const ambitoAlimentoSchema = z.enum(AMBITOS_ALIMENTO);

/** RN-AL-02: de dónde sale cada alimento. */
export const FUENTES_ALIMENTO = ["argenfoods", "usda", "open_food_facts", "usuario", "plataforma"] as const;
export type FuenteAlimento = (typeof FUENTES_ALIMENTO)[number];
export const fuenteAlimentoSchema = z.enum(FUENTES_ALIMENTO);

/** C-20 (design D1): C-21 mapea las categorías de ARGENFOODS y USDA a esta lista. */
export const CATEGORIAS_ALIMENTO = [
  "lacteos",
  "carnes",
  "pescados_y_mariscos",
  "huevos",
  "cereales_y_derivados",
  "legumbres",
  "verduras",
  "frutas",
  "frutos_secos_y_semillas",
  "grasas_y_aceites",
  "azucares_y_dulces",
  "bebidas",
  "comidas_preparadas",
  "snacks",
  "suplementos",
  "otros",
] as const;
export type CategoriaAlimento = (typeof CATEGORIAS_ALIMENTO)[number];
export const categoriaAlimentoSchema = z.enum(CATEGORIAS_ALIMENTO);

/** US-050: metas distintas para días de entrenamiento y de descanso. */
export const TIPOS_DIA = ["entreno", "descanso", "todos"] as const;
export type TipoDia = (typeof TIPOS_DIA)[number];
export const tipoDiaSchema = z.enum(TIPOS_DIA);

export const ORIGENES_META = ["calculada", "manual", "profesional"] as const;
export type OrigenMeta = (typeof ORIGENES_META)[number];
export const origenMetaSchema = z.enum(ORIGENES_META);

/** RN-NU-05 y RN-NU-07: cómo se cargó cada ítem de una comida. */
export const ORIGENES_ITEM_COMIDA = ["manual", "ia", "rapida", "copia", "dieta"] as const;
export type OrigenItemComida = (typeof ORIGENES_ITEM_COMIDA)[number];
export const origenItemComidaSchema = z.enum(ORIGENES_ITEM_COMIDA);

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

/** C-41: qué cuenta un desafío del gimnasio. */
export const TIPOS_DESAFIO = ["cantidad_entrenamientos", "volumen_ejercicio", "racha"] as const;
export type TipoDesafio = (typeof TIPOS_DESAFIO)[number];
export const tipoDesafioSchema = z.enum(TIPOS_DESAFIO);

/** C-41: qué mide cada logro del catálogo. */
export const METRICAS_LOGRO = ["entrenamientos", "records", "racha", "desafios"] as const;
export type MetricaLogro = (typeof METRICAS_LOGRO)[number];
export const metricaLogroSchema = z.enum(METRICAS_LOGRO);
