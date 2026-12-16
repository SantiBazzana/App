import { z } from "zod";

/**
 * Notificaciones, avisos, recordatorios y resumen semanal (C-43). Los datos salen del servidor:
 * acá se valida lo que devuelven las RPC (regla dura 5) y viven las cuentas de presentación, el
 * armado de las push (design D3, sin datos sensibles) y la agenda de recordatorios (D5).
 */

export const TITULO_AVISO_MAX = 60;
export const CUERPO_AVISO_MAX = 300;
export const AVISOS_POR_DIA = 5;
export const MAX_HORARIOS_COMIDA = 3;
export const TOPE_NOTIFICACIONES_PROGRAMADAS = 60;
export const TOKENS_POR_LOTE_EXPO = 100;
export const URL_EXPO_PUSH = "https://exp.host/--/api/v2/push/send";

const cantidad = z.number().int().min(0);
const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// -----------------------------------------------------------------------------
// Avisos
// -----------------------------------------------------------------------------
export const avisoSchema = z.object({
  titulo: z.string().trim().min(1).max(TITULO_AVISO_MAX),
  cuerpo: z.string().trim().min(1).max(CUERPO_AVISO_MAX),
});
export type AvisoEntrada = z.infer<typeof avisoSchema>;

// "analisis_ia" (C-28): análisis de comida que terminó en la cola de reintentos. Sale por push y
// se ve en la bandeja (C-29).
// "meta_profesional" (C-33): un profesional invitado cambió tus metas o la habilitación de «bajar grasa».
// Sale por push y en la bandeja; nunca lleva los valores.
// "fin_de_servicio" (C-54): la cadena se dio de baja. `titulo` trae su nombre y `semana` el último día.
export const TIPOS_NOTIFICACION = ["aviso", "comentario", "resumen", "analisis_ia", "meta_profesional", "fin_de_servicio", "dieta", "meta_nutricionista", "deficit_nutricionista"] as const;
export type TipoNotificacion = (typeof TIPOS_NOTIFICACION)[number];

const notificacionSchema = z.object({
  id: z.uuid(),
  tipo: z.enum(TIPOS_NOTIFICACION),
  titulo: z.string().nullable(),
  cuerpo: z.string().nullable(),
  texto: z.string().nullable(),
  autor_nombre: z.string().nullable(),
  autor_apellido: z.string().nullable(),
  semana: fecha.nullable(),
  entrenamiento_id: z.uuid().nullable(),
  creada_en: z.string(),
  leida_en: z.string().nullable(),
  /** Solo en "analisis_ia": qué análisis abrir y si salió bien. */
  analisis_id: z.uuid().nullable(),
  analisis_ok: z.boolean().nullable(),
});
export type Notificacion = z.infer<typeof notificacionSchema>;

export function misNotificacionesDesdeServidor(crudo: unknown): Notificacion[] {
  return z.array(notificacionSchema).parse(crudo);
}

const avisoDelPanelSchema = z.object({
  id: z.uuid(),
  titulo: z.string(),
  cuerpo: z.string(),
  sede_id: z.uuid().nullable(),
  sede_nombre: z.string().nullable(),
  solo_en_riesgo: z.boolean(),
  autor_nombre: z.string().nullable(),
  autor_apellido: z.string().nullable(),
  creado_en: z.string(),
  destinatarios: cantidad,
});
export type AvisoDelPanel = z.infer<typeof avisoDelPanelSchema>;

export function avisoDelPanelDesdeServidor(crudo: unknown): AvisoDelPanel[] {
  return z.array(avisoDelPanelSchema).parse(crudo);
}

export const preferenciasSchema = z.object({ avisos: z.boolean(), comentarios: z.boolean(), resumen: z.boolean() });
export type PreferenciasDeNotificacion = z.infer<typeof preferenciasSchema>;
export const PREFERENCIAS_NOTIFICACION_POR_DEFECTO: PreferenciasDeNotificacion = { avisos: true, comentarios: true, resumen: true };

// -----------------------------------------------------------------------------
// Push (D2, D3)
// -----------------------------------------------------------------------------
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** «15 de enero», a partir de `AAAA-MM-DD`. */
export function fechaLarga(dia: string): string {
  const [, mes, numero] = dia.split("-").map(Number) as [number, number, number];
  return `${numero} de ${MESES[mes - 1] ?? ""}`;
}

/** Lo que dicen la push y la bandeja cuando la cadena se da de baja (C-54). */
export function textoFinDeServicio(cadena: string, ultimoDia: string): { titulo: string; cuerpo: string } {
  return { titulo: `${cadena} deja de usar la app`, cuerpo: `Descargá tus datos antes del ${fechaLarga(ultimoDia)}.` };
}

export interface PendienteDePush {
  notificacionId: string;
  expoToken: string;
  tipo: TipoNotificacion;
  avisoTitulo: string | null;
  avisoCuerpo: string | null;
  autorNombre: string | null;
  referenciaId: string;
  /** Solo en "analisis_ia": si el análisis terminó bien. */
  analisisListo?: boolean | null;
}

const pendienteCrudoSchema = z.object({
  notificacion_id: z.uuid(),
  expo_token: z.string(),
  tipo: z.enum(TIPOS_NOTIFICACION),
  aviso_titulo: z.string().nullable(),
  aviso_cuerpo: z.string().nullable(),
  autor_nombre: z.string().nullable(),
  referencia_id: z.uuid(),
  analisis_ok: z.boolean().nullable().optional(),
});

export function pendientesDeServidor(crudo: unknown): PendienteDePush[] {
  return z.array(pendienteCrudoSchema).parse(crudo).map((p) => ({
    notificacionId: p.notificacion_id,
    expoToken: p.expo_token,
    tipo: p.tipo,
    avisoTitulo: p.aviso_titulo,
    avisoCuerpo: p.aviso_cuerpo,
    autorNombre: p.autor_nombre,
    referenciaId: p.referencia_id,
    analisisListo: p.analisis_ok ?? null,
  }));
}

export interface MensajePush {
  to: string;
  title: string;
  body: string;
  sound: "default";
  data: { tipo: TipoNotificacion; id: string };
}

/**
 * Lo que sale por Expo, Apple y Google. Nunca lleva alimentación, medidas ni contenido de
 * entrenamientos: el comentario va sin su texto, el resumen sin números y el análisis de comida
 * solo dice si terminó (C-28).
 */
export function armarMensajePush(p: PendienteDePush): MensajePush {
  const datos = { tipo: p.tipo, id: p.referenciaId } as const;
  if (p.tipo === "aviso") {
    return { to: p.expoToken, title: p.avisoTitulo ?? "", body: p.avisoCuerpo ?? "", sound: "default", data: datos };
  }
  if (p.tipo === "comentario") {
    return { to: p.expoToken, title: "Tu entrenador te comentó", body: p.autorNombre ?? "", sound: "default", data: datos };
  }
  if (p.tipo === "analisis_ia") {
    return p.analisisListo
      ? { to: p.expoToken, title: "Tu análisis de comida está listo", body: "Revisalo y confirmá la comida.", sound: "default", data: datos }
      : { to: p.expoToken, title: "No pudimos analizar tu foto", body: "Podés cargar la comida a mano.", sound: "default", data: datos };
  }
  if (p.tipo === "fin_de_servicio") {
    const t = textoFinDeServicio(p.avisoTitulo ?? "", p.avisoCuerpo ?? "");
    return { to: p.expoToken, title: t.titulo, body: t.cuerpo, sound: "default", data: datos };
  }
  // C-55: sin alimentos, calorías ni el nombre de la dieta.
  if (p.tipo === "dieta") {
    return { to: p.expoToken, title: "Tu nutricionista actualizó tu dieta", body: "Entrá a la app para verla.", sound: "default", data: datos };
  }
  if (p.tipo === "meta_nutricionista") {
    return { to: p.expoToken, title: "Tu nutricionista cambió tus metas", body: "Entrá a la app para verlo.", sound: "default", data: datos };
  }
  if (p.tipo === "deficit_nutricionista") {
    return { to: p.expoToken, title: "Tu nutricionista cambió tus objetivos", body: "Entrá a la app para verlo.", sound: "default", data: datos };
  }
  if (p.tipo === "meta_profesional") {
    return { to: p.expoToken, title: "Tu profesional cambió tus metas", body: "Entrá a la app para verlo.", sound: "default", data: datos };
  }
  return { to: p.expoToken, title: "Tu semana está lista", body: "Mirá cómo te fue", sound: "default", data: datos };
}

export function mensajesDeExpo(pendientes: readonly PendienteDePush[]): MensajePush[] {
  return pendientes.map(armarMensajePush);
}

export interface ResultadoDeEnvio {
  id: string;
  estado: "enviada" | "reintentar" | "fallida";
  tokensMuertos: string[];
}

export interface RespuestaHttp {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}
export type FetchDeExpo = (
  url: string,
  init: { method: "POST"; headers: Record<string, string>; body: string },
) => Promise<RespuestaHttp>;

const ticketSchema = z.object({
  status: z.enum(["ok", "error"]),
  details: z.object({ error: z.string().optional() }).passthrough().optional(),
});
const respuestaExpoSchema = z.object({ data: z.array(ticketSchema) });

type SuerteDeTicket = "ok" | "muerto" | "temporal";

function suerteDe(ticket: z.infer<typeof ticketSchema> | undefined): SuerteDeTicket {
  if (!ticket) return "temporal";
  if (ticket.status === "ok") return "ok";
  return ticket.details?.error === "DeviceNotRegistered" ? "muerto" : "temporal";
}

/**
 * Manda los pendientes a Expo de a 100 y decide, por notificación, si quedó enviada, hay que
 * reintentar o falló para siempre. Una notificación con varios dispositivos se da por enviada si
 * llegó a alguno. El `fetch` se inyecta para probarlo sin red.
 */
export async function procesarEnvio(
  pendientes: readonly PendienteDePush[],
  opciones: { fetch: FetchDeExpo; token?: string; url?: string },
): Promise<ResultadoDeEnvio[]> {
  const suertes = new Array<SuerteDeTicket>(pendientes.length).fill("temporal");
  for (let desde = 0; desde < pendientes.length; desde += TOKENS_POR_LOTE_EXPO) {
    const lote = pendientes.slice(desde, desde + TOKENS_POR_LOTE_EXPO);
    try {
      const respuesta = await opciones.fetch(opciones.url ?? URL_EXPO_PUSH, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(opciones.token ? { Authorization: `Bearer ${opciones.token}` } : {}),
        },
        body: JSON.stringify(mensajesDeExpo(lote)),
      });
      if (!respuesta.ok) continue;
      const tickets = respuestaExpoSchema.safeParse(await respuesta.json());
      if (!tickets.success) continue;
      lote.forEach((_, i) => {
        suertes[desde + i] = suerteDe(tickets.data.data[i]);
      });
    } catch {
      // Red caída o Expo roto: queda "temporal" y se reintenta en la corrida siguiente.
    }
  }

  const porNotificacion = new Map<string, { ok: boolean; temporal: boolean; muertos: string[] }>();
  pendientes.forEach((p, i) => {
    const actual = porNotificacion.get(p.notificacionId) ?? { ok: false, temporal: false, muertos: [] };
    const suerte = suertes[i];
    if (suerte === "ok") actual.ok = true;
    else if (suerte === "muerto") actual.muertos.push(p.expoToken);
    else actual.temporal = true;
    porNotificacion.set(p.notificacionId, actual);
  });
  return [...porNotificacion].map(([id, r]) => ({
    id,
    estado: r.ok ? "enviada" : r.temporal ? "reintentar" : "fallida",
    tokensMuertos: r.muertos,
  }));
}

// -----------------------------------------------------------------------------
// Recordatorios locales (D5)
// -----------------------------------------------------------------------------
export interface Recordatorios {
  entrenar: { activo: boolean; dias: number[]; hora: string };
  comidas: { activo: boolean; horarios: string[] };
}

const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

const inicial: Recordatorios = {
  entrenar: { activo: false, dias: [1, 3, 5], hora: "18:00" },
  comidas: { activo: false, horarios: [] },
};

export const configuracionDeRecordatorios = { inicial };

export type ValidacionDeRecordatorios = { ok: true; valor: Recordatorios } | { ok: false; errores: string[] };

/** Días 1 (lunes) a 7 (domingo), horas `HH:MM` y hasta 3 horarios de comida sin repetir. */
export function validarRecordatorios(r: Recordatorios): ValidacionDeRecordatorios {
  const errores: string[] = [];
  const { entrenar, comidas } = r;
  if (!HORA.test(entrenar.hora)) errores.push("entrenar.hora");
  if (entrenar.dias.some((d) => !Number.isInteger(d) || d < 1 || d > 7) || new Set(entrenar.dias).size !== entrenar.dias.length) {
    errores.push("entrenar.dias");
  }
  if (entrenar.activo && entrenar.dias.length === 0) errores.push("entrenar.dias");
  if (comidas.horarios.length > MAX_HORARIOS_COMIDA) errores.push("comidas.horarios");
  if (comidas.horarios.some((h) => !HORA.test(h)) || new Set(comidas.horarios).size !== comidas.horarios.length) {
    errores.push("comidas.horarios");
  }
  if (comidas.activo && comidas.horarios.length === 0) errores.push("comidas.horarios");
  return errores.length === 0 ? { ok: true, valor: r } : { ok: false, errores: [...new Set(errores)] };
}

export interface RecordatorioProgramado {
  clave: string;
  tipo: "entrenar" | "comida";
  fecha: string;
  hora: number;
  minuto: number;
}

const MS_POR_DIA = 86_400_000;

function sumarDias(f: string, dias: number): string {
  const [a, m, d] = f.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(a, m - 1, d) + dias * MS_POR_DIA).toISOString().slice(0, 10);
}

function diaDeSemana(f: string): number {
  const [a, m, d] = f.split("-").map(Number) as [number, number, number];
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return dia === 0 ? 7 : dia;
}

/**
 * Lo que hay que tener programado en el teléfono para los próximos días. La app la vuelve a
 * calcular al abrirse y al terminar un entrenamiento: así "ya entrenaste hoy" apaga solo el de hoy.
 * Son avisos de una sola vez (no repetidos) para poder saltear un día, y quedan por debajo del tope
 * de 64 notificaciones programadas de iOS.
 */
export function agendaDeRecordatorios(
  r: Recordatorios,
  ahora: { hoy: string; minutosAhora: number; entrenoHoy: boolean; dias?: number },
): RecordatorioProgramado[] {
  const horizonte = ahora.dias ?? 14;
  const salida: RecordatorioProgramado[] = [];
  const agregar = (tipo: RecordatorioProgramado["tipo"], f: string, hhmm: string, hoy: boolean) => {
    const [hora, minuto] = hhmm.split(":").map(Number) as [number, number];
    if (hoy && hora * 60 + minuto <= ahora.minutosAhora) return;
    salida.push({ clave: `${tipo}:${f}:${hhmm}`, tipo, fecha: f, hora, minuto });
  };
  for (let i = 0; i < horizonte; i += 1) {
    const f = sumarDias(ahora.hoy, i);
    if (r.entrenar.activo && r.entrenar.dias.includes(diaDeSemana(f)) && !(i === 0 && ahora.entrenoHoy)) {
      agregar("entrenar", f, r.entrenar.hora, i === 0);
    }
    if (r.comidas.activo) {
      for (const h of r.comidas.horarios) agregar("comida", f, h, i === 0);
    }
  }
  return salida
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora - b.hora || a.minuto - b.minuto)
    .slice(0, TOPE_NOTIFICACIONES_PROGRAMADAS);
}

// -----------------------------------------------------------------------------
// Resumen semanal (D6)
// -----------------------------------------------------------------------------
const resumenSchema = z.object({
  semana: fecha,
  desde: fecha,
  hasta: fecha,
  entrenamientos: cantidad,
  volumenKg: z.number().min(0),
  anterior: z.object({ entrenamientos: cantidad, volumenKg: z.number().min(0) }),
  nutricion: z
    .object({
      diasRegistrados: cantidad,
      kcalPromedio: z.number().nullable(),
      proteinasPromedio: z.number().nullable(),
      metaKcal: z.number().nullable(),
      metaProteinasG: z.number().nullable(),
    })
    .nullable(),
});
export type ResumenDeLaSemana = z.infer<typeof resumenSchema>;

export function resumenSemanalDesdeServidor(crudo: unknown): ResumenDeLaSemana {
  return resumenSchema.parse(crudo);
}

export interface ResumenPresentado {
  semana: string;
  desde: string;
  hasta: string;
  entrenamientos: { valor: number; diferencia: number };
  volumen: { valor: number; porcentaje: number | null };
  nutricion: {
    dias: number;
    kcal: { promedio: number | null; meta: number | null; diferencia: number | null };
    proteinas: { promedio: number | null; meta: number | null; cumplida: boolean | null };
  } | null;
}

export function presentarResumen(r: ResumenDeLaSemana): ResumenPresentado {
  const n = r.nutricion;
  return {
    semana: r.semana,
    desde: r.desde,
    hasta: r.hasta,
    entrenamientos: { valor: r.entrenamientos, diferencia: r.entrenamientos - r.anterior.entrenamientos },
    volumen: {
      valor: r.volumenKg,
      porcentaje:
        r.anterior.volumenKg > 0 ? Math.round(((r.volumenKg - r.anterior.volumenKg) / r.anterior.volumenKg) * 100) : null,
    },
    nutricion: n
      ? {
          dias: n.diasRegistrados,
          kcal: {
            promedio: n.kcalPromedio,
            meta: n.metaKcal,
            diferencia: n.kcalPromedio !== null && n.metaKcal !== null ? Math.round(n.kcalPromedio - n.metaKcal) : null,
          },
          proteinas: {
            promedio: n.proteinasPromedio,
            meta: n.metaProteinasG,
            cumplida: n.proteinasPromedio !== null && n.metaProteinasG !== null ? n.proteinasPromedio >= n.metaProteinasG : null,
          },
        }
      : null,
  };
}

/** Lunes de la semana `delta` semanas antes (negativo) o después de `lunes`. */
export function semanaDelResumen(lunes: string, delta: number): string {
  return sumarDias(lunes, delta * 7);
}
