// API pública de @app/shared: núcleo de dominio compartido por móvil, web y servidor (regla dura 6).

export const NOMBRE_PAQUETE = "@app/shared";

// Tipos generados desde el esquema local con `pnpm db:types` (no editar a mano).
export type { Database, Json } from "./database.types";

// Utilidades
export { redondear } from "./util/redondear";
export { exito, fallo, type Resultado } from "./util/resultado";

// Dominio
export * from "./dominio/enums";
export { etiquetas } from "./dominio/etiquetas.es-AR";

// Entrenamiento
export type { EjercicioParaMetricas, SerieParaMetricas } from "./entrenamiento/tipos";
export {
  kilosEfectivos,
  serieCuenta,
  volumenEntrenamiento,
  volumenSerie,
  type KilosEfectivos,
  type VolumenEntrenamiento,
  type VolumenSerie,
} from "./entrenamiento/volumen";
export { estimar1RM, mejor1RM, MAX_REPS_1RM } from "./entrenamiento/uno-rm";
export { recordsDeSerie, type RecordsDeSerie } from "./entrenamiento/records";
export {
  distribucionMuscular,
  PESO_MUSCULO_SECUNDARIO,
  type DistribucionMuscular,
} from "./entrenamiento/distribucion-muscular";
export { fechaDeDia, fechaLocal, lunesDeSemana, rachaSemanal, semanaLocal } from "./entrenamiento/racha";
export {
  diasEntrenados,
  entrenamientoParaProgreso,
  mejorSerie,
  metricasDeSesion,
  metricasPorSemana,
  nivelMuscular,
  repeticionesDeEntrenamiento,
  semanasDelPeriodo,
  seriesQueCuentan,
  UMBRALES_NIVEL_MUSCULAR,
  type EntrenamientoLocalParaProgreso,
  type EntrenamientoParaProgreso,
  type EntrenamientoParaSemana,
  type MejorSerie,
  type MetricasDeSemana,
  type MetricasDeSesion,
  type NivelMuscular,
  type SemanaDelPeriodo,
  type SesionDeEjercicio,
} from "./entrenamiento/progreso";
export {
  resumenDeEntrenamiento,
  type DatosResumen,
  type MusculoTrabajado,
  type ResumenEntrenamiento,
} from "./entrenamiento/resumen";

// Rutinas (C-13)
export {
  agruparConSiguiente,
  moverEjercicio,
  normalizarSuperseries,
  quitarDeSuperserie,
  segmentosDeRutina,
  type ConGrupo,
  type Segmento,
} from "./rutinas/superseries";
export {
  formatearDuracion,
  resumenDeEjercicios,
  resumenObjetivos,
  type ObjetivosRutina,
} from "./rutinas/resumen";

// Nutrición
export { calcularEdad, MAYORIA_DE_EDAD, type FechaISO } from "./nutricion/edad";
export { CONSTANTE_MIFFLIN, metabolismoBasal, type DatosBasal } from "./nutricion/metabolismo";
export {
  PARAMETROS_NUTRICIONALES_POR_DEFECTO,
  type ParametrosNutricionales,
} from "./nutricion/parametros";
export {
  calcularMetas,
  type ErrorMetas,
  type MetasNutricionales,
  type PerfilNutricional,
} from "./nutricion/metas";
export {
  armarParametrosDeMeta,
  diferenciaDeMacrosNotable,
  kcalDeMacros,
  metaDelDia,
  TOLERANCIA_MACROS,
  type Macros,
  type MetaGuardada,
  type ParametrosDeMeta,
} from "./nutricion/metas-del-dia";
export {
  progresoContraMeta,
  totalesDelDia,
  vistaPreviaItem,
  type CantidadItem,
  type ItemDelDia,
  type Progreso,
  type ProgresoDelDia,
  type TotalesDelDia,
  type ValoresItem,
  type ValoresPor100g,
} from "./nutricion/diario";
export {
  camposFueraDeLimite,
  LIMITES_POR_100G,
  totalesDeReceta,
  valoresDePorcion,
  valoresPor100g,
  vistaPreviaReceta,
  type CampoDePorcion,
  type IngredienteDeReceta,
  type TotalesDeReceta,
  type ValoresDePorcion,
  type ValoresPor100gCompletos,
} from "./nutricion/alimentos-propios";
export {
  mesDe,
  periodoAnterior,
  periodoSiguiente,
  resumenHistorialNutricion,
  semanaDe,
  sumarDias,
  type DiaNutricion,
  type FilaHistorialNutricion,
  type PeriodoHistorial,
  type PromedioHistorialNutricion,
  type ResumenHistorialNutricion,
} from "./nutricion/historial";
export {
  edicionComidaSchema,
  errorDeRango,
  NOTA_COMIDA_MAXIMO,
  rangoDeFiltro,
  type EdicionComida,
  type ErrorDeRango,
  type FiltroFechas,
  type RangoFechas,
} from "./nutricion/galeria";

// Validación
export { camposConError } from "./validacion/errores";
export {
  ejercicioPersonalizadoSchema,
  MAX_TEXTO_EJERCICIO,
  revisarSecundarios,
  type EjercicioPersonalizado,
} from "./validacion/ejercicio";
export { serieSchema, type SerieValidada } from "./validacion/serie";
export {
  ejercicioDeRutinaSchema,
  ejerciciosParaGuardar,
  MAX_EJERCICIOS_RUTINA,
  MAX_NOMBRE_RUTINA,
  MAX_NOTAS_EJERCICIO_RUTINA,
  MAX_NOTAS_RUTINA,
  rutinaSchema,
  type EjercicioDeRutina,
  type EjercicioDeRutinaEntrada,
  type Rutina,
} from "./validacion/rutina";
export {
  ejercicioDeEntrenamientoSchema,
  entrenamientoSyncSchema,
  MAX_EJERCICIOS_ENTRENAMIENTO,
  MAX_NOTA_EJERCICIO_ENTRENAMIENTO,
  MAX_NOTAS_ENTRENAMIENTO,
  MAX_SERIES_EJERCICIO,
  MAX_TITULO_ENTRENAMIENTO,
  RANGO_PESO_CORPORAL_KG,
  serieRegistradaSchema,
  type EntrenamientoSync,
  type EntrenamientoSyncEntrada,
} from "./validacion/entrenamiento";
export {
  advertenciaKcalMacros,
  alimentoPersonalizadoSchema,
  MARGEN_KCAL_MACROS,
  type AdvertenciaKcal,
  type AlimentoPersonalizado,
} from "./validacion/alimento";
export {
  calcularRecetaPorPorcion,
  recetaSchema,
  type IngredienteReceta,
  type ValoresPorPorcion,
} from "./validacion/receta";
export { tipoDeErrorAuth, type TipoErrorAuth } from "./validacion/errores-auth";
export {
  contrasenaSchema,
  crearRegistroSchema,
  emailSchema,
  FECHA_NACIMIENTO_MINIMA,
  LARGO_MINIMO_CONTRASENA,
  type DatosRegistro,
} from "./validacion/registro";
export {
  crearCuestionarioNutricionalSchema,
  RANGO_ALTURA_CM,
  RANGO_PESO_KG,
  type CuestionarioNutricional,
} from "./validacion/cuestionario";
export {
  metaEditadaSchema,
  RANGO_AGUA_ML,
  RANGO_KCAL,
  RANGO_MACRO_G,
  type MetaEditada,
} from "./validacion/metas";

// Legal (textos provisorios hasta la revisión legal de C-49)
export {
  CONSENTIMIENTOS_OPCIONALES,
  DOCUMENTOS_LEGALES,
  textoDeConsentimiento,
  TEXTO_AUTORIZACION_TUTOR,
  TEXTO_PERFIL_SOCIAL,
  versionVigente,
  type DocumentoLegal,
  type SeccionLegal,
  type TextoConsentimiento,
  type TipoConsentimientoOpcional,
} from "./legal/textos";

// Unidades (solo presentación)
export {
  KG_POR_LB,
  kgALb,
  kmAM,
  lbAKg,
  M_POR_KM,
  mAKm,
  mostrarDistancia,
  mostrarPeso,
  pesoIngresadoAKg,
} from "./unidades/unidades";

// Plataforma (C-08): alta de cadenas, Jefe inicial y alta masiva de socios
export {
  leerCsvSocios,
  MAX_BYTES_CSV,
  MAX_FILAS_CSV,
  type ErrorArchivoCsv,
  type ErrorFilaCsv,
  type FilaSocioCsv,
  type ListadoSocios,
  type MotivoFilaCsv,
} from "./plataforma/csv-socios";
export {
  alimentoGlobalSchema,
  ANALISIS_IA_POR_SOCIO_DIA,
  cadenaNuevaSchema,
  confirmaBaja,
  ejercicioGlobalSchema,
  emailDeConsentimientoSchema,
  porcionGlobalSchema,
  ESTADOS_INVITACION_LOTE,
  invitacionPlataformaSchema,
  jefeInicialSchema,
  marcaSchema,
  resumenLote,
  ROLES_INVITABLES,
  sedeNuevaSchema,
  slugSchema,
  sugerirSlug,
  type EstadoInvitacionLote,
  type ResumenLote,
} from "./plataforma/esquemas";
export {
  avanceBorradoSchema,
  borrableDesde,
  DIAS_ANTES_DE_BORRAR_CADENA,
  diasParaBorrar,
  ETAPAS_BORRADO,
  porcentajeBorrado,
  resumenBorradoSchema,
  type AvanceBorrado,
  type EtapaBorrado,
  type ResumenBorrado,
} from "./plataforma/baja-cadena";
export {
  aCsv,
  archivosDeExportacion,
  armarZip,
  datosDeCadenaSchema,
  TEMAS_EXPORTACION,
  type ArchivoExportado,
  type DatosDeCadena,
} from "./plataforma/exportacion-cadena";
export {
  codigoDeError,
  sumarJefeInicial,
  type DatosJefe,
  type DependenciasJefe,
  type JefeSumado,
} from "./plataforma/jefe-inicial";

// Mails transaccionales (C-08)
export {
  crearEnviadorEnMemoria,
  crearEnviadorMailpit,
  crearEnviadorResend,
  type EnviadorDeMails,
  type Mail,
  type ResultadoEnvio,
} from "./mails/enviador";
export {
  escaparHtml,
  mailBienvenidaJefe,
  mailInvitacionProfesional,
  mailInvitacionSocio,
  mailPedidoTutor,
  mailTutorAutorizado,
  mailSumadoAlEquipo,
  type ContenidoMail,
  type MarcaDeMail,
} from "./mails/plantillas";

// Autorización del tutor (C-52)
export * from "./tutor/esquemas";

// Importación de alimentos (C-21)
export {
  alimentoImportadoSchema,
  fueraDeMargen,
  normalizarTexto,
  porcionImportadaSchema,
  type AlimentoImportado,
  type FueraDeMargen,
} from "./alimentos/importacion";
export {
  alimentosDeUsda,
  camposDeNutrientes,
  KCAL_MAXIMAS_100G,
  leerListaUsda,
  leerPorciones,
  valoresDeUsda,
  type CampoNutriente,
  type EntradaListaUsda,
  type ErrorListaUsda,
  type MotivoListaUsda,
  type PorcionCasera,
  type ResultadoListaUsda,
  type ValoresUsda,
} from "./alimentos/usda";
export { alimentoDePlato, valoresDePlato, type Macros100g, type Plato } from "./alimentos/platos";
export { indicesDeColumnas, partirLineaCsv } from "./util/csv";

// Datos del titular: exportar y borrar (C-25)
export * from "./datos-titular/esquemas";
export * from "./fotos-comida/esquemas";
export * from "./cuerpo/cuerpo";

// Biblioteca global de ejercicios (C-10)
export * from "./ejercicios/biblioteca";

// Exportar el historial en CSV (C-19)
export * from "./historial/csv";

// Seguimiento del entrenador y comentarios (C-40)
export * from "./entrenador";

// Observabilidad (C-26): lista blanca de lo que se manda a Sentry.
export {
  filtrarEvento,
  filtrarMigaja,
  type EventoObservable,
  type MigajaObservable,
} from "./observabilidad/privacidad";
export { opcionesObservabilidad } from "./observabilidad/opciones";

// Desafíos, ranking y logros (C-41)
export * from "./desafios";

// Funciones sociales (C-46)
export * from "./social";

// Métricas del gimnasio y socios en riesgo (C-42)
export * from "./metricas";
export * from "./notificaciones";

// Análisis de fotos de comida con IA (C-28)
export * from "./ia-fotos";

// Enlace compartido de solo lectura (C-31)
export * from "./compartir/enlaces";
export * from "./compartir/informe";
export * from "./profesional/acceso";
export * from "./profesional/acceso.es-AR";

// Dietas del nutricionista de la cadena (C-55)
export * from "./nutricion/dietas";

// Código de barras y Open Food Facts (C-45)
export { digitoVerificadorGtin, esCodigoBarrasCanonico, normalizarCodigoBarras } from "./alimentos/codigo-barras";
export {
  borradorCodigoSchema,
  CODIGOS_ERROR_CODIGO_BARRAS,
  ORIGENES_CODIGO_BARRAS,
  pedidoBuscarCodigoSchema,
  respuestaBuscarCodigoSchema,
  TOPE_CONSULTAS_CODIGO_BARRAS,
  VENTANA_CONSULTAS_CODIGO_BARRAS_MINUTOS,
  type BorradorCodigo,
  type CodigoErrorCodigoBarras,
  type OrigenCodigoBarras,
  type PedidoBuscarCodigo,
  type RespuestaBuscarCodigo,
} from "./alimentos/codigo-barras-esquemas";
export {
  mapearProductoOpenFoodFacts,
  type NutrienteFaltante,
  type ProductoMapeado,
  type ProductoOpenFoodFacts,
} from "./alimentos/open-food-facts";
