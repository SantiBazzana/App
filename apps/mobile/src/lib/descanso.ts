import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { t } from "@/i18n/t";
import type { EjercicioLocal } from "@/offline/tipos";
import { leerValor } from "./sesion";

/**
 * Temporizador de descanso (C-16, D5 y D6). El estado se guarda en AsyncStorage para que la cuenta
 * regresiva siga igual después de un cierre; el aviso de fin es una notificación local programada,
 * que suena aunque la app esté en segundo plano o cerrada (RN-EN-04).
 */

export const DESCANSO_MINIMO_S = 5;
export const DESCANSO_MAXIMO_S = 15 * 60;
export const DESCANSOS_RAPIDOS_S = [30, 60, 90, 120, 180, 300] as const;
export const PASO_AJUSTE_S = 15;

export interface EstadoDescanso {
  entrenamientoId: string;
  /** La serie que lo arrancó; null si se eligió a mano. */
  serieId: string | null;
  /** ISO de cuándo termina. */
  finEn: string;
  duracionS: number;
  notificacionId: string | null;
}

const CLAVE_ESTADO = "descanso:estado";
const CLAVE_AVISO_PERMISO = "descanso:aviso-permiso";
const CANAL = "descanso";

/**
 * Duración del descanso al marcar una serie de ese ejercicio, o null (D5 y D13): solo si el ejercicio
 * tiene descanso definido y, en una superserie, solo con el último ejercicio del grupo.
 */
export function descansoAlMarcar(ejercicios: readonly EjercicioLocal[], ejercicioLocalId: string): number | null {
  const ordenados = [...ejercicios].sort((a, b) => a.orden - b.orden);
  const i = ordenados.findIndex((e) => e.id === ejercicioLocalId);
  const ej = ordenados[i];
  if (!ej) return null;
  const siguiente = ordenados[i + 1];
  if (ej.grupoSuperserie != null && siguiente?.grupoSuperserie === ej.grupoSuperserie) return null;
  return ej.descansoS != null && ej.descansoS > 0 ? ej.descansoS : null;
}

/** Descanso escrito a mano ("1:45") → segundos, entre 0:05 y 15:00; null si no vale. */
export function leerDescansoEscrito(texto: string): number | null {
  const leido = leerValor(texto, "tiempo", "kg");
  if (!leido.ok || leido.valor == null) return null;
  return leido.valor >= DESCANSO_MINIMO_S && leido.valor <= DESCANSO_MAXIMO_S ? leido.valor : null;
}

/** Segundos que faltan, redondeados hacia arriba (la cuenta muestra 0:01 hasta el final). */
export function restanteS(estado: EstadoDescanso, ahora: Date = new Date()): number {
  return Math.max(0, Math.ceil((Date.parse(estado.finEn) - ahora.getTime()) / 1000));
}

async function guardar(estado: EstadoDescanso | null): Promise<void> {
  if (estado) await AsyncStorage.setItem(CLAVE_ESTADO, JSON.stringify(estado));
  else await AsyncStorage.removeItem(CLAVE_ESTADO);
}

function esEstado(valor: unknown): valor is EstadoDescanso {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return typeof v.entrenamientoId === "string" && typeof v.finEn === "string" && typeof v.duracionS === "number";
}

async function leerGuardado(): Promise<EstadoDescanso | null> {
  const crudo = await AsyncStorage.getItem(CLAVE_ESTADO);
  if (!crudo) return null;
  try {
    const valor: unknown = JSON.parse(crudo);
    return esEstado(valor) ? valor : null;
  } catch {
    return null;
  }
}

async function cancelarAviso(id: string | null): Promise<void> {
  if (id) await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}

/** Pide el permiso la primera vez que hace falta (D6). */
async function hayPermiso(): Promise<boolean> {
  const actual = await Notifications.getPermissionsAsync();
  if (actual.granted) return true;
  if (!actual.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function programarAviso(segundos: number, cuerpo: string | undefined): Promise<string | null> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: t("sesion.canalDescanso"),
      // eslint-disable-next-line import/namespace -- el enum se reexporta con `export *` desde un archivo de tipos y la regla no lo sigue; existe en tiempo de ejecución.
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 400, 200, 400],
    });
  }
  return Notifications.scheduleNotificationAsync({
    content: { title: t("sesion.terminoDescanso"), body: cuerpo ?? t("sesion.seguirConLaSerie"), sound: "default" },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: segundos, channelId: CANAL },
  });
}

/** Programa el aviso si hay permiso; si se niega, avisa una sola vez (D6). */
async function avisoPara(segundos: number, cuerpo: string | undefined): Promise<{ id: string | null; avisarPermisoNegado: boolean }> {
  if (await hayPermiso()) return { id: await programarAviso(segundos, cuerpo), avisarPermisoNegado: false };
  const yaAvisado = (await AsyncStorage.getItem(CLAVE_AVISO_PERMISO)) === "1";
  if (!yaAvisado) await AsyncStorage.setItem(CLAVE_AVISO_PERMISO, "1");
  return { id: null, avisarPermisoNegado: !yaAvisado };
}

export interface Arrancar {
  entrenamientoId: string;
  serieId: string | null;
  duracionS: number;
  /** Texto de la notificación, por ejemplo "Press de banca · seguí con la serie 3". */
  cuerpo?: string;
}

/** Arranca un descanso: reemplaza el que esté en curso y cancela su aviso. */
export async function arrancarDescanso(
  datos: Arrancar,
  ahora: Date = new Date(),
): Promise<{ estado: EstadoDescanso; avisarPermisoNegado: boolean }> {
  const anterior = await leerGuardado();
  await cancelarAviso(anterior?.notificacionId ?? null);
  const duracionS = Math.min(Math.max(Math.round(datos.duracionS), 1), DESCANSO_MAXIMO_S);
  const aviso = await avisoPara(duracionS, datos.cuerpo);
  const estado: EstadoDescanso = {
    entrenamientoId: datos.entrenamientoId,
    serieId: datos.serieId,
    finEn: new Date(ahora.getTime() + duracionS * 1000).toISOString(),
    duracionS,
    notificacionId: aviso.id,
  };
  await guardar(estado);
  return { estado, avisarPermisoNegado: aviso.avisarPermisoNegado };
}

/** ±15 s (D6): reprograma el aviso; con tope de 15 minutos y, al llegar a cero, termina el descanso. */
export async function ajustarDescanso(deltaS: number, ahora: Date = new Date(), cuerpo?: string): Promise<EstadoDescanso | null> {
  const actual = await leerGuardado();
  if (!actual) return null;
  const nuevo = Math.min(restanteS(actual, ahora) + deltaS, DESCANSO_MAXIMO_S);
  await cancelarAviso(actual.notificacionId);
  if (nuevo <= 0) {
    await guardar(null);
    return null;
  }
  const permitido = (await Notifications.getPermissionsAsync()).granted;
  const estado: EstadoDescanso = {
    ...actual,
    finEn: new Date(ahora.getTime() + nuevo * 1000).toISOString(),
    duracionS: Math.max(actual.duracionS, nuevo),
    notificacionId: permitido ? await programarAviso(nuevo, cuerpo) : null,
  };
  await guardar(estado);
  return estado;
}

/** Saltar, desmarcar la serie que lo arrancó, terminar o descartar (D6). */
export async function cancelarDescanso(): Promise<void> {
  const actual = await leerGuardado();
  await cancelarAviso(actual?.notificacionId ?? null);
  await guardar(null);
}

/**
 * El descanso guardado de la sesión en curso, o null. Se descarta si la sesión ya no está en curso
 * (y se cancela su aviso) o si ya terminó.
 */
export async function leerEstadoDescanso(entrenamientoIdEnCurso: string | null, ahora: Date = new Date()): Promise<EstadoDescanso | null> {
  const actual = await leerGuardado();
  if (!actual) return null;
  if (actual.entrenamientoId !== entrenamientoIdEnCurso) {
    await cancelarDescanso();
    return null;
  }
  if (restanteS(actual, ahora) <= 0) {
    await guardar(null);
    return null;
  }
  return actual;
}
