import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  agendaDeRecordatorios,
  configuracionDeRecordatorios,
  fechaLocal,
  misNotificacionesDesdeServidor,
  PREFERENCIAS_NOTIFICACION_POR_DEFECTO,
  preferenciasSchema,
  resumenSemanalDesdeServidor,
  textoFinDeServicio,
  validarRecordatorios,
  type Notificacion,
  type PreferenciasDeNotificacion,
  type Recordatorios,
  type ResumenDeLaSemana,
} from "@app/shared";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { z } from "zod";
import { t } from "@/i18n/t";
import { nombreDeAutor } from "./comentarios";
import { supabase } from "./supabase";
import { zonaDelTelefono } from "./progreso";

/**
 * Notificaciones, avisos, recordatorios y resumen en la app (C-43). Las push las manda el servidor
 * (Edge Function enviar-push); los recordatorios son locales: se programan en este teléfono y no
 * pasan por ningún servidor (design D1 y D5).
 */

export const NOTIFICACIONES_POR_PAGINA = 20;
const PREFIJO_RECORDATORIO = "recordatorio:";
const CLAVE_TOKEN = "push:token";
const DIA_MS = 86_400_000;

// ---------------------------------------------------------------------------------------------
// Servidor
// ---------------------------------------------------------------------------------------------

export interface CursorNotificaciones {
  creadoEn: string;
  id: string;
}

export async function traerNotificaciones(gimnasioId: string, cursor: CursorNotificaciones | null): Promise<Notificacion[]> {
  const { data, error } = await supabase.rpc("mis_notificaciones", {
    p_gimnasio: gimnasioId,
    p_antes_creado: cursor?.creadoEn,
    p_antes_id: cursor?.id,
    p_limite: NOTIFICACIONES_POR_PAGINA,
  });
  if (error) throw error;
  return misNotificacionesDesdeServidor(data);
}

export async function traerSinLeer(gimnasioId: string): Promise<number> {
  const { data, error } = await supabase.rpc("notificaciones_sin_leer", { p_gimnasio: gimnasioId });
  if (error) throw error;
  return z.coerce.number().int().min(0).parse(data);
}

export async function marcarLeida(id: string): Promise<void> {
  const { error } = await supabase.rpc("marcar_notificacion_leida", { p_id: id });
  if (error) throw error;
}

export async function traerPreferencias(gimnasioId: string, usuarioId: string): Promise<PreferenciasDeNotificacion> {
  const { data, error } = await supabase
    .from("preferencia_notificacion")
    .select("avisos, comentarios, resumen")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) throw error;
  const r = preferenciasSchema.safeParse(data);
  return r.success ? r.data : PREFERENCIAS_NOTIFICACION_POR_DEFECTO;
}

export async function guardarPreferencias(gimnasioId: string, p: PreferenciasDeNotificacion): Promise<void> {
  const { error } = await supabase.rpc("guardar_preferencias_notificacion", {
    p_gimnasio: gimnasioId,
    p_avisos: p.avisos,
    p_comentarios: p.comentarios,
    p_resumen: p.resumen,
  });
  if (error) throw error;
}

export async function traerResumen(gimnasioId: string, semana: string | null): Promise<ResumenDeLaSemana> {
  const { data, error } = await supabase.rpc("mi_resumen_semanal", { p_gimnasio: gimnasioId, p_semana: semana ?? undefined });
  if (error) throw error;
  return resumenSemanalDesdeServidor(data);
}

// ---------------------------------------------------------------------------------------------
// Permiso y token de este teléfono
// ---------------------------------------------------------------------------------------------

export type EstadoPermiso = "concedido" | "pendiente" | "denegado";

export async function estadoDelPermiso(): Promise<EstadoPermiso> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return "concedido";
  return p.canAskAgain ? "pendiente" : "denegado";
}

export async function pedirPermiso(): Promise<EstadoPermiso> {
  const actual = await estadoDelPermiso();
  if (actual !== "pendiente") return actual;
  const p = await Notifications.requestPermissionsAsync();
  if (p.granted) return "concedido";
  return p.canAskAgain ? "pendiente" : "denegado";
}

/** Registra el token de Expo de este teléfono en la cadena activa (una app por cadena, DD-13). */
export async function registrarEsteTelefono(gimnasioId: string): Promise<"registrado" | "sin_permiso" | "error"> {
  try {
    if ((await estadoDelPermiso()) !== "concedido") return "sin_permiso";
    const proyecto = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(proyecto ? { projectId: proyecto } : undefined);
    const { error } = await supabase.rpc("registrar_dispositivo", {
      p_gimnasio: gimnasioId,
      p_token: token,
      p_plataforma: Platform.OS === "ios" ? "ios" : "android",
    });
    if (error) return "error";
    await AsyncStorage.setItem(CLAVE_TOKEN, token);
    return "registrado";
  } catch {
    return "error";
  }
}

/** Al cerrar sesión: este teléfono deja de recibir las push de la cuenta. */
export async function quitarEsteTelefono(): Promise<void> {
  const token = await AsyncStorage.getItem(CLAVE_TOKEN);
  if (!token) return;
  try {
    const { error } = await supabase.rpc("quitar_dispositivo", { p_token: token });
    if (!error) await AsyncStorage.removeItem(CLAVE_TOKEN);
  } catch {
    // Sin conexión: el token queda y el servidor lo borra cuando Expo lo dé por muerto.
  }
}

// ---------------------------------------------------------------------------------------------
// Recordatorios locales
// ---------------------------------------------------------------------------------------------

const claveRecordatorios = (usuarioId: string, gimnasioId: string) => `recordatorios:${usuarioId}:${gimnasioId}`;

export async function leerRecordatorios(usuarioId: string, gimnasioId: string): Promise<Recordatorios> {
  const crudo = await AsyncStorage.getItem(claveRecordatorios(usuarioId, gimnasioId));
  if (!crudo) return configuracionDeRecordatorios.inicial;
  try {
    const v = validarRecordatorios(JSON.parse(crudo) as Recordatorios);
    return v.ok ? v.valor : configuracionDeRecordatorios.inicial;
  } catch {
    return configuracionDeRecordatorios.inicial;
  }
}

export async function guardarRecordatorios(usuarioId: string, gimnasioId: string, r: Recordatorios): Promise<void> {
  await AsyncStorage.setItem(claveRecordatorios(usuarioId, gimnasioId), JSON.stringify(r));
}

export async function cancelarRecordatorios(): Promise<void> {
  const programadas = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    programadas
      .filter((p) => p.identifier.startsWith(PREFIJO_RECORDATORIO))
      .map((p) => Notifications.cancelScheduledNotificationAsync(p.identifier)),
  );
}

/**
 * Deja programado lo que dice la configuración para los próximos días. Se llama al abrir la app,
 * al guardar la configuración y al terminar un entrenamiento (`entrenoHoy` apaga el de hoy).
 */
export async function reprogramarRecordatorios(
  usuarioId: string,
  gimnasioId: string,
  opciones: { entrenoHoy: boolean; ahora?: Date },
): Promise<number> {
  await cancelarRecordatorios();
  if ((await estadoDelPermiso()) !== "concedido") return 0;
  const config = await leerRecordatorios(usuarioId, gimnasioId);
  const ahora = opciones.ahora ?? new Date();
  const agenda = agendaDeRecordatorios(config, {
    hoy: fechaLocal(ahora, zonaDelTelefono()),
    minutosAhora: ahora.getHours() * 60 + ahora.getMinutes(),
    entrenoHoy: opciones.entrenoHoy,
  });
  for (const r of agenda) {
    const [a, m, d] = r.fecha.split("-").map(Number) as [number, number, number];
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIJO_RECORDATORIO}${r.clave}`,
      content: {
        title: t(r.tipo === "entrenar" ? "notificaciones.recordatorioEntrenarTitulo" : "notificaciones.recordatorioComidaTitulo"),
        body: t(r.tipo === "entrenar" ? "notificaciones.recordatorioEntrenarTexto" : "notificaciones.recordatorioComidaTexto"),
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(a, m - 1, d, r.hora, r.minuto) },
    });
  }
  return agenda.length;
}

// ---------------------------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------------------------

export function textoDeNotificacion(n: Notificacion): { titulo: string; bajada: string } {
  if (n.tipo === "aviso") return { titulo: n.titulo ?? "", bajada: n.cuerpo ?? "" };
  if (n.tipo === "comentario") {
    return {
      titulo: t("notificaciones.comentarioTitulo"),
      bajada: t("notificaciones.comentarioBajada", { autor: nombreDeAutor(n.autor_nombre, n.autor_apellido), texto: n.texto ?? "" }),
    };
  }
  if (n.tipo === "fin_de_servicio") {
    const texto = textoFinDeServicio(n.titulo ?? "", n.semana ?? "");
    return { titulo: texto.titulo, bajada: texto.cuerpo };
  }
  if (n.tipo === "analisis_ia") {
    return n.analisis_ok
      ? { titulo: t("notificaciones.analisisTitulo"), bajada: t("notificaciones.analisisBajada") }
      : { titulo: t("notificaciones.analisisErrorTitulo"), bajada: t("notificaciones.analisisErrorBajada") };
  }
  if (n.tipo === "dieta" || n.tipo === "meta_nutricionista" || n.tipo === "deficit_nutricionista") {
    return { titulo: t(`notificaciones.${n.tipo}Titulo`), bajada: t(`notificaciones.${n.tipo}Bajada`) };
  }
  if (n.tipo === "meta_profesional") {
    const quien = n.autor_nombre ?? t("notificaciones.tuProfesional");
    const clave = n.cuerpo === "deficit_habilitado" ? "metaProfesionalDeficitHabilitado" : n.cuerpo === "deficit_quitado" ? "metaProfesionalDeficitQuitado" : "metaProfesionalMetas";
    return { titulo: t("notificaciones.metaProfesionalTitulo"), bajada: t(`notificaciones.${clave}`, { quien }) };
  }
  return { titulo: t("notificaciones.resumenTitulo"), bajada: t("notificaciones.resumenBajada") };
}

const hora = (iso: string, zona: string) => {
  const p = new Intl.DateTimeFormat("es-AR", { timeZone: zona, hour: "numeric", minute: "2-digit", hour12: false }).formatToParts(new Date(iso));
  const v = (tipo: string) => p.find((x) => x.type === tipo)?.value ?? "";
  return `${Number(v("hour"))}:${v("minute")}`;
};

/** "Hoy, 9:00", "Ayer, 20:14" o "viernes 11/12". */
export function cuandoLlego(iso: string, ahora: Date, zona: string): string {
  const dias = Math.round((Date.parse(fechaLocal(ahora, zona)) - Date.parse(fechaLocal(new Date(iso), zona))) / DIA_MS);
  if (dias <= 0) return t("notificaciones.hoyA", { hora: hora(iso, zona) });
  if (dias === 1) return t("notificaciones.ayerA", { hora: hora(iso, zona) });
  const p = new Intl.DateTimeFormat("es-AR", { timeZone: zona, weekday: "long", day: "numeric", month: "numeric" }).formatToParts(new Date(iso));
  const v = (tipo: string) => p.find((x) => x.type === tipo)?.value ?? "";
  return `${v("weekday")} ${v("day")}/${v("month")}`;
}
