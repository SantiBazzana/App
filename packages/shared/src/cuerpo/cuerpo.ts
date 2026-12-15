import { z } from "zod";
import { redondear } from "../util/redondear";

// C-34: medidas corporales y fotos de progreso. Se guarda en kg, cm y mm (regla dura 7); la conversión
// kg ↔ lb vive en `unidades/`. Los rangos y los topes valen lo mismo que en la migración
// 20270112120000_medidas_fotos_progreso.sql (la base los vuelve a comprobar).

/** Rangos válidos de cada tipo de medida. */
export const RANGOS_MEDIDA = {
  peso_kg: { min: 20, max: 400 },
  grasa_pct: { min: 2, max: 75 },
  perimetro_cm: { min: 10, max: 300 },
  pliegue_mm: { min: 1, max: 80 },
} as const;

/** Las medidas que siempre aparecen (04_modelo_de_datos.md §medida_corporal). */
export const MEDIDAS_FIJAS = ["peso_kg", "grasa_pct", "cintura_cm", "cadera_cm", "brazo_cm", "pierna_cm"] as const;
export type MedidaFija = (typeof MEDIDAS_FIJAS)[number];

export const TIPOS_ZONA = ["perimetro", "pliegue"] as const;
export type TipoZona = (typeof TIPOS_ZONA)[number];

export const POSES_FOTO = ["frente", "perfil", "espalda"] as const;
export type PoseFoto = (typeof POSES_FOTO)[number];

export const MAX_ZONAS_ACTIVAS = 30;
export const MAX_FOTOS_POR_FECHA = 3;
export const LARGO_MAX_NOMBRE_ZONA = 40;
export const LARGO_MAX_NOTA_MEDIDA = 280;
export const FECHA_MINIMA_CUERPO = "2000-01-01";
export { URL_FIRMADA_FOTO_PROGRESO_SEGUNDOS } from "./constantes";
/** Lado mayor de la foto de progreso al reducirla en el teléfono. */
export const LADO_MAX_FOTO_PROGRESO_PX = 1600;

/** Nombres que ofrece «Agregar zona» como atajo; el socio puede escribir cualquiera. */
export const ZONAS_SUGERIDAS: Readonly<Record<TipoZona, readonly string[]>> = {
  pliegue: ["Tricipital", "Bicipital", "Subescapular", "Suprailíaco", "Abdominal", "Muslo", "Pantorrilla"],
  perimetro: ["Pecho", "Cuello", "Antebrazo", "Pantorrilla"],
};

/** Códigos con que la base rechaza un pedido de medidas o fotos (los traduce la app). */
export const CODIGOS_CUERPO = [
  "SIN_SESION",
  "NO_ES_MIEMBRO",
  "CADENA_SUSPENDIDA",
  "SIN_CONSENTIMIENTO",
  "FALTA_FECHA_NACIMIENTO",
  "REQUIERE_AUTORIZACION_TUTOR",
  "FOTOS_SOLO_MAYORES",
  "FECHA_INVALIDA",
  "MEDIDA_VACIA",
  "MEDIDA_DESCONOCIDA",
  "VALOR_FUERA_DE_RANGO",
  "NOTA_INVALIDA",
  "NOMBRE_INVALIDO",
  "ZONA_DUPLICADA",
  "ZONA_INVALIDA",
  "DEMASIADAS_ZONAS",
  "DEMASIADAS_FOTOS_FECHA",
  "POSE_REPETIDA",
  "FOTO_INVALIDA",
  "MEDIDA_INVALIDA",
  "SUBIDA_FALLIDA",
] as const;
export type CodigoCuerpo = (typeof CODIGOS_CUERPO)[number];

type ClaveDeRango = MedidaFija | TipoZona;

function rangoDe(clave: ClaveDeRango): { readonly min: number; readonly max: number } {
  if (clave === "peso_kg") return RANGOS_MEDIDA.peso_kg;
  if (clave === "grasa_pct") return RANGOS_MEDIDA.grasa_pct;
  if (clave === "pliegue") return RANGOS_MEDIDA.pliegue_mm;
  return RANGOS_MEDIDA.perimetro_cm;
}

/** ¿El valor entra en el rango de esa medida? (`perimetro` y `pliegue` son los tipos de una zona propia). */
export function validarValorDeMedida(clave: ClaveDeRango, valor: number): boolean {
  if (!Number.isFinite(valor)) return false;
  const { min, max } = rangoDe(clave);
  return valor >= min && valor <= max;
}

/** Igual que `privado.normalizar` de la base: sin acentos, en minúsculas y con espacios simples. */
export function nombreZonaNormalizado(nombre: string): string {
  return nombre
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Ruta de la foto en el bucket `fotos-progreso`: `<persona>/<cadena>/<foto>.jpg`. Es la misma que arma la
 * base en `foto_progreso.storage_path`; el teléfono no la elige.
 */
export function rutaFotoProgreso(usuarioId: string, gimnasioId: string, fotoId: string): string {
  for (const [nombre, valor] of [["usuario", usuarioId], ["cadena", gimnasioId], ["foto", fotoId]] as const) {
    if (!UUID.test(valor)) {
      throw new Error(`rutaFotoProgreso: el ${nombre} no es un uuid`);
    }
  }
  return `${usuarioId}/${gimnasioId}/${fotoId}.jpg`.toLowerCase();
}

const fechaSchema = z
  .string()
  .regex(FECHA)
  .refine((f) => f >= FECHA_MINIMA_CUERPO && !Number.isNaN(Date.parse(f)));
const medidaOpcional = (clave: ClaveDeRango) =>
  z
    .number()
    .refine((v) => validarValorDeMedida(clave, v))
    .nullish();

/** Lo que carga el socio en «Nueva medición». Al menos un valor (fijo o de una zona). */
export const medicionSchema = z
  .strictObject({
    fecha: fechaSchema,
    peso_kg: medidaOpcional("peso_kg"),
    grasa_pct: medidaOpcional("grasa_pct"),
    cintura_cm: medidaOpcional("cintura_cm"),
    cadera_cm: medidaOpcional("cadera_cm"),
    brazo_cm: medidaOpcional("brazo_cm"),
    pierna_cm: medidaOpcional("pierna_cm"),
    // El rango exacto depende del tipo de la zona: lo comprueba el formulario y la base.
    zonas: z
      .record(
        z.string().regex(UUID),
        z
          .number()
          .refine((v) => v >= RANGOS_MEDIDA.pliegue_mm.min && v <= RANGOS_MEDIDA.perimetro_cm.max)
          .nullable(),
      )
      .optional(),
    nota: z.string().max(LARGO_MAX_NOTA_MEDIDA).nullish(),
  })
  .refine(
    (m) =>
      MEDIDAS_FIJAS.some((clave) => m[clave] != null) || Object.values(m.zonas ?? {}).some((valor) => valor != null),
    { message: "MEDIDA_VACIA" },
  );
export type MedicionACargar = z.infer<typeof medicionSchema>;

/** Los valores de la medición, tal como los pide la RPC `guardar_medida` (sin fecha ni nota). */
export function armarValoresMedicion(m: MedicionACargar): Record<MedidaFija, number | null> & { zonas: Record<string, number | null> } {
  return {
    peso_kg: m.peso_kg ?? null,
    grasa_pct: m.grasa_pct ?? null,
    cintura_cm: m.cintura_cm ?? null,
    cadera_cm: m.cadera_cm ?? null,
    brazo_cm: m.brazo_cm ?? null,
    pierna_cm: m.pierna_cm ?? null,
    zonas: { ...(m.zonas ?? {}) },
  };
}

// -----------------------------------------------------------------------------
// Evolución
// -----------------------------------------------------------------------------

/** Una fila de `medida_corporal` (lo que lee la app con PostgREST). */
export interface MedicionCorporal {
  readonly id: string;
  readonly fecha: string;
  readonly peso_kg: number | null;
  readonly grasa_pct: number | null;
  readonly cintura_cm: number | null;
  readonly cadera_cm: number | null;
  readonly brazo_cm: number | null;
  readonly pierna_cm: number | null;
  readonly nota: string | null;
}

/** Una fila de `valor_zona_medida`. */
export interface ValorDeZona {
  readonly medida_id: string;
  readonly zona_id: string;
  readonly valor: number;
}

export interface PuntoDeMedida {
  readonly fecha: string;
  readonly valor: number;
}

export type ClaveDeMedida = { readonly fija: MedidaFija } | { readonly zona: string };

/** Los puntos de una medida (fija o zona propia) en orden de fecha; las fechas sin ese valor no cuentan. */
export function puntosDeMedida(
  datos: { readonly mediciones: readonly MedicionCorporal[]; readonly valoresDeZona: readonly ValorDeZona[] },
  clave: ClaveDeMedida,
): PuntoDeMedida[] {
  const puntos: PuntoDeMedida[] = [];
  if ("fija" in clave) {
    for (const m of datos.mediciones) {
      const valor = m[clave.fija];
      if (valor !== null) puntos.push({ fecha: m.fecha, valor });
    }
  } else {
    const fechaDe = new Map(datos.mediciones.map((m) => [m.id, m.fecha] as const));
    for (const v of datos.valoresDeZona) {
      const fecha = fechaDe.get(v.medida_id);
      if (v.zona_id === clave.zona && fecha !== undefined) puntos.push({ fecha, valor: v.valor });
    }
  }
  return puntos.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
}

export const PERIODOS_CUERPO = ["3m", "6m", "1a", "todo"] as const;
export type PeriodoCuerpo = (typeof PERIODOS_CUERPO)[number];

const MESES_DEL_PERIODO: Readonly<Record<Exclude<PeriodoCuerpo, "todo">, number>> = { "3m": 3, "6m": 6, "1a": 12 };

/** Fecha (AAAA-MM-DD) desde la que cuenta el período, contra `hoy`; null con «todo». Ajusta fin de mes. */
export function desdeDelPeriodo(periodo: PeriodoCuerpo, hoy: string): string | null {
  if (periodo === "todo") return null;
  const [anio, mes, dia] = hoy.split("-").map(Number) as [number, number, number];
  const indice = anio * 12 + (mes - 1) - MESES_DEL_PERIODO[periodo];
  const anioNuevo = Math.floor(indice / 12);
  const mesNuevo = (indice % 12) + 1;
  const ultimoDia = new Date(Date.UTC(anioNuevo, mesNuevo, 0)).getUTCDate();
  const texto = (n: number, largo: number) => String(n).padStart(largo, "0");
  return `${texto(anioNuevo, 4)}-${texto(mesNuevo, 2)}-${texto(Math.min(dia, ultimoDia), 2)}`;
}

/** Puntos del período elegido. */
export function puntosDelPeriodo(puntos: readonly PuntoDeMedida[], periodo: PeriodoCuerpo, hoy: string): PuntoDeMedida[] {
  const desde = desdeDelPeriodo(periodo, hoy);
  return desde === null ? [...puntos] : puntos.filter((p) => p.fecha >= desde);
}

/** Último valor menos el primero del período, a un decimal; null con menos de dos puntos. */
export function variacionDelPeriodo(puntos: readonly PuntoDeMedida[], periodo: PeriodoCuerpo, hoy: string): number | null {
  const enPeriodo = puntosDelPeriodo(puntos, periodo, hoy);
  const primero = enPeriodo[0];
  const ultimo = enPeriodo[enPeriodo.length - 1];
  if (!primero || !ultimo || enPeriodo.length < 2) return null;
  return redondear(ultimo.valor - primero.valor, 1);
}

export interface ResumenDePeso {
  readonly fecha: string;
  readonly pesoKg: number;
  readonly variacionKg: number | null;
}

/** Para la tarjeta «Cuerpo»: el último peso y su variación contra el peso anterior. */
export function resumenDePeso(mediciones: readonly MedicionCorporal[]): ResumenDePeso | null {
  const pesos = puntosDeMedida({ mediciones, valoresDeZona: [] }, { fija: "peso_kg" });
  const ultimo = pesos[pesos.length - 1];
  if (!ultimo) return null;
  const anterior = pesos[pesos.length - 2];
  return {
    fecha: ultimo.fecha,
    pesoKg: ultimo.valor,
    variacionKg: anterior ? redondear(ultimo.valor - anterior.valor, 1) : null,
  };
}

// -----------------------------------------------------------------------------
// Fotos
// -----------------------------------------------------------------------------

/** Una fila de `foto_progreso`. */
export interface FotoProgreso {
  readonly id: string;
  readonly fecha: string;
  readonly pose: PoseFoto | null;
  readonly storage_path: string;
  readonly confirmada_en: string | null;
}

const ORDEN_POSE: Readonly<Record<PoseFoto, number>> = { frente: 0, perfil: 1, espalda: 2 };
const ordenDePose = (pose: PoseFoto | null): number => (pose === null ? POSES_FOTO.length : ORDEN_POSE[pose]);

const confirmadas = (fotos: readonly FotoProgreso[]) => fotos.filter((f) => f.confirmada_en !== null);

/** Fotos confirmadas agrupadas por fecha (la más reciente primero), con las poses en orden. */
export function agruparFotosPorFecha(fotos: readonly FotoProgreso[]): { fecha: string; fotos: FotoProgreso[] }[] {
  const grupos = new Map<string, FotoProgreso[]>();
  for (const f of confirmadas(fotos)) {
    grupos.set(f.fecha, [...(grupos.get(f.fecha) ?? []), f]);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([fecha, lista]) => ({ fecha, fotos: lista.sort((a, b) => ordenDePose(a.pose) - ordenDePose(b.pose)) }));
}

/** Fechas con al menos una foto confirmada, la más reciente primero. */
export function fechasComparables(fotos: readonly FotoProgreso[]): string[] {
  return agruparFotosPorFecha(fotos).map((g) => g.fecha);
}

export interface ParParaComparar {
  readonly antes: FotoProgreso;
  readonly despues: FotoProgreso;
  /** La pose que comparten; null si no hay una en común y se muestran las primeras de cada fecha. */
  readonly pose: PoseFoto | null;
}

/** Las dos fotos a mostrar lado a lado: con la pose pedida si las dos fechas la tienen. */
export function parParaComparar(
  fotos: readonly FotoProgreso[],
  fechaAntes: string,
  fechaDespues: string,
  poseDeseada: PoseFoto,
): ParParaComparar | null {
  const grupos = agruparFotosPorFecha(fotos);
  const deAntes = grupos.find((g) => g.fecha === fechaAntes)?.fotos ?? [];
  const deDespues = grupos.find((g) => g.fecha === fechaDespues)?.fotos ?? [];
  const primeraAntes = deAntes[0];
  const primeraDespues = deDespues[0];
  if (!primeraAntes || !primeraDespues) return null;
  const antes = deAntes.find((f) => f.pose === poseDeseada);
  const despues = deDespues.find((f) => f.pose === poseDeseada);
  if (antes && despues) return { antes, despues, pose: poseDeseada };
  return { antes: primeraAntes, despues: primeraDespues, pose: null };
}
