import { describe, expect, it } from "vitest";
import {
  agendaDeRecordatorios,
  armarMensajePush,
  avisoDelPanelDesdeServidor,
  avisoSchema,
  configuracionDeRecordatorios,
  MAX_HORARIOS_COMIDA,
  mensajesDeExpo,
  misNotificacionesDesdeServidor,
  pendientesDeServidor,
  presentarResumen,
  procesarEnvio,
  resumenSemanalDesdeServidor,
  semanaDelResumen,
  validarRecordatorios,
  type Recordatorios,
  type PendienteDePush,
} from ".";

const uuid = (n: number) => `e4300000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("avisoSchema", () => {
  it("acepta un aviso válido y recorta los espacios", () => {
    const r = avisoSchema.safeParse({ titulo: "  Hola ", cuerpo: " Mañana cerramos " });
    expect(r.success && r.data).toEqual({ titulo: "Hola", cuerpo: "Mañana cerramos" });
  });
  it("rechaza título vacío, de 61 y texto de 301", () => {
    expect(avisoSchema.safeParse({ titulo: "  ", cuerpo: "x" }).success).toBe(false);
    expect(avisoSchema.safeParse({ titulo: "t".repeat(61), cuerpo: "x" }).success).toBe(false);
    expect(avisoSchema.safeParse({ titulo: "t".repeat(60), cuerpo: "c".repeat(300) }).success).toBe(true);
    expect(avisoSchema.safeParse({ titulo: "t", cuerpo: "c".repeat(301) }).success).toBe(false);
  });
});

describe("respuestas del servidor", () => {
  it("valida la bandeja y el historial", () => {
    const filas = misNotificacionesDesdeServidor([
      { id: uuid(1), tipo: "resumen", titulo: null, cuerpo: null, texto: null, autor_nombre: null, autor_apellido: null,
        semana: "2026-12-07", entrenamiento_id: null, creada_en: "2026-12-14T12:00:00Z", leida_en: null, analisis_id: null, analisis_ok: null },
      { id: uuid(3), tipo: "analisis_ia", titulo: null, cuerpo: null, texto: null, autor_nombre: null, autor_apellido: null,
        semana: null, entrenamiento_id: null, creada_en: "2026-12-14T12:00:00Z", leida_en: null, analisis_id: uuid(4), analisis_ok: true },
    ]);
    expect(filas[0]?.tipo).toBe("resumen");
    expect(filas[1]).toMatchObject({ tipo: "analisis_ia", analisis_id: uuid(4), analisis_ok: true });
    expect(() => misNotificacionesDesdeServidor([{ id: "no" }])).toThrow();
    const avisos = avisoDelPanelDesdeServidor([
      { id: uuid(2), titulo: "A", cuerpo: "B", sede_id: null, sede_nombre: null, solo_en_riesgo: true,
        autor_nombre: "Julián", autor_apellido: null, creado_en: "2026-12-11T13:12:00Z", destinatarios: 23 },
    ]);
    expect(avisos[0]?.destinatarios).toBe(23);
  });
});

describe("armarMensajePush (D3: sin datos sensibles)", () => {
  const base = { notificacionId: uuid(1), expoToken: "ExponentPushToken[a]", referenciaId: uuid(9), autorNombre: null, avisoTitulo: null, avisoCuerpo: null };
  it("el aviso lleva su título y su texto", () => {
    const m = armarMensajePush({ ...base, tipo: "aviso", avisoTitulo: "Horarios", avisoCuerpo: "Cerramos a las 18" });
    expect(m).toMatchObject({ to: "ExponentPushToken[a]", title: "Horarios", body: "Cerramos a las 18", data: { tipo: "aviso", id: uuid(9) } });
  });
  it("el comentario lleva el nombre del entrenador y no el texto", () => {
    const m = armarMensajePush({ ...base, tipo: "comentario", autorNombre: "Camila" });
    expect(m.title).toBe("Tu entrenador te comentó");
    expect(m.body).toBe("Camila");
    expect(Object.keys(m.data).sort()).toEqual(["id", "tipo"]);
  });
  it("el resumen no lleva números", () => {
    const m = armarMensajePush({ ...base, tipo: "resumen" });
    expect(m.title).toBe("Tu semana está lista");
    expect(m.body).not.toMatch(/\d/);
  });
  it("el análisis de comida listo no lleva datos de la comida (C-28)", () => {
    const m = armarMensajePush({ ...base, tipo: "analisis_ia", analisisListo: true });
    expect(m.title).toBe("Tu análisis de comida está listo");
    expect(m.body).not.toMatch(/\d|kcal|gramos/i);
    expect(m.data).toEqual({ tipo: "analisis_ia", id: uuid(9) });
  });
  it("el análisis que falló ofrece la carga manual (C-28)", () => {
    const m = armarMensajePush({ ...base, tipo: "analisis_ia", analisisListo: false });
    expect(m.title).toBe("No pudimos analizar tu foto");
    expect(m.body).toBe("Podés cargar la comida a mano.");
  });
  it("el cambio de metas por un profesional avisa quién, no qué (C-33)", () => {
    const m = armarMensajePush({ ...base, tipo: "meta_profesional" });
    expect(m.title).toBe("Tu profesional cambió tus metas");
    expect(m.body).not.toMatch(/\d|kcal|gramos|@/i);
    expect(m.data).toEqual({ tipo: "meta_profesional", id: uuid(9) });
  });
  it("los avisos del nutricionista no dicen qué comer (C-55)", () => {
    for (const tipo of ["dieta", "meta_nutricionista"] as const) {
      const m = armarMensajePush({ ...base, tipo });
      expect(m.title).toMatch(/^Tu nutricionista/);
      expect(`${m.title} ${m.body}`).not.toMatch(/\d|kcal|gramos|@/i);
      expect(m.data.tipo).toBe(tipo);
    }
  });
  it("lee el estado del análisis que manda la base (C-28)", () => {
    const [p] = pendientesDeServidor([
      { notificacion_id: uuid(1), expo_token: "ExponentPushToken[a]", tipo: "analisis_ia", aviso_titulo: null,
        aviso_cuerpo: null, autor_nombre: null, referencia_id: uuid(9), analisis_ok: false },
    ]);
    expect(p?.tipo).toBe("analisis_ia");
    expect(p?.analisisListo).toBe(false);
  });
});

describe("procesarEnvio (Expo simulado)", () => {
  const pend = (n: number, token: string, notif = uuid(n)): PendienteDePush => ({
    notificacionId: notif, expoToken: token, tipo: "aviso", avisoTitulo: "T", avisoCuerpo: "C", autorNombre: null, referenciaId: uuid(100),
  });
  const respuesta = (tickets: unknown[]) => ({ ok: true, status: 200, json: async () => ({ data: tickets }) });

  it("manda en lotes de 100", async () => {
    const llamadas: number[] = [];
    const fetchFalso = async (_url: string, init: { body: string }) => {
      const mensajes = JSON.parse(init.body) as unknown[];
      llamadas.push(mensajes.length);
      return respuesta(mensajes.map(() => ({ status: "ok", id: "x" })));
    };
    const pendientes = Array.from({ length: 250 }, (_, i) => pend(i + 1, `ExponentPushToken[t${i}]`));
    const r = await procesarEnvio(pendientes, { fetch: fetchFalso, token: "secreto" });
    expect(llamadas).toEqual([100, 100, 50]);
    expect(r).toHaveLength(250);
    expect(r.every((x) => x.estado === "enviada")).toBe(true);
  });
  it("una notificación con dos dispositivos se envía si alguno anduvo y borra el muerto", async () => {
    const fetchFalso = async () =>
      respuesta([{ status: "ok", id: "1" }, { status: "error", message: "x", details: { error: "DeviceNotRegistered" } }]);
    const r = await procesarEnvio([pend(1, "ExponentPushToken[a]", uuid(1)), pend(1, "ExponentPushToken[b]", uuid(1))], { fetch: fetchFalso });
    expect(r).toEqual([{ id: uuid(1), estado: "enviada", tokensMuertos: ["ExponentPushToken[b]"] }]);
  });
  it("si todos los tokens están muertos queda fallida", async () => {
    const fetchFalso = async () => respuesta([{ status: "error", message: "x", details: { error: "DeviceNotRegistered" } }]);
    const r = await procesarEnvio([pend(1, "ExponentPushToken[a]")], { fetch: fetchFalso });
    expect(r).toEqual([{ id: uuid(1), estado: "fallida", tokensMuertos: ["ExponentPushToken[a]"] }]);
  });
  it("un error temporal o una caída de Expo se reintenta", async () => {
    const temporal = async () => respuesta([{ status: "error", message: "x", details: { error: "MessageRateExceeded" } }]);
    expect((await procesarEnvio([pend(1, "ExponentPushToken[a]")], { fetch: temporal }))[0]?.estado).toBe("reintentar");
    const caido = async () => ({ ok: false, status: 503, json: async () => ({}) });
    expect((await procesarEnvio([pend(1, "ExponentPushToken[a]")], { fetch: caido }))[0]?.estado).toBe("reintentar");
    const roto = async () => { throw new Error("red"); };
    expect((await procesarEnvio([pend(1, "ExponentPushToken[a]")], { fetch: roto }))[0]?.estado).toBe("reintentar");
  });
  it("manda el token de acceso en el encabezado", async () => {
    let auth = "";
    const fetchFalso = async (_u: string, init: { headers: Record<string, string> }) => { auth = init.headers["Authorization"] ?? ""; return respuesta([{ status: "ok" }]); };
    await procesarEnvio([pend(1, "ExponentPushToken[a]")], { fetch: fetchFalso, token: "abc" });
    expect(auth).toBe("Bearer abc");
  });
  it("mensajesDeExpo arma un mensaje por dispositivo", () => {
    expect(mensajesDeExpo([pend(1, "ExponentPushToken[a]"), pend(2, "ExponentPushToken[b]")])).toHaveLength(2);
  });
});

describe("recordatorios", () => {
  const apagados: Recordatorios = { entrenar: { activo: false, dias: [1, 3, 5], hora: "18:00" }, comidas: { activo: false, horarios: [] } };
  it("la configuración inicial está apagada", () => {
    expect(configuracionDeRecordatorios.inicial.entrenar.activo).toBe(false);
    expect(configuracionDeRecordatorios.inicial.comidas.activo).toBe(false);
  });
  it("apagados no generan nada", () => {
    expect(agendaDeRecordatorios(apagados, { hoy: "2026-12-14", minutosAhora: 600, entrenoHoy: false })).toEqual([]);
  });
  it("entrenar lunes, miércoles y viernes a las 18:00", () => {
    const c: Recordatorios = { ...apagados, entrenar: { activo: true, dias: [1, 3, 5], hora: "18:00" } };
    // 2026-12-14 es lunes.
    const a = agendaDeRecordatorios(c, { hoy: "2026-12-14", minutosAhora: 600, entrenoHoy: false, dias: 7 });
    expect(a.map((x) => x.fecha)).toEqual(["2026-12-14", "2026-12-16", "2026-12-18"]);
    expect(a.every((x) => x.hora === 18 && x.minuto === 0 && x.tipo === "entrenar")).toBe(true);
  });
  it("si ya entrenó hoy, hoy no suena y el próximo día sí", () => {
    const c: Recordatorios = { ...apagados, entrenar: { activo: true, dias: [1, 3], hora: "18:00" } };
    const a = agendaDeRecordatorios(c, { hoy: "2026-12-14", minutosAhora: 600, entrenoHoy: true, dias: 7 });
    expect(a.map((x) => x.fecha)).toEqual(["2026-12-16"]);
  });
  it("no programa lo que ya pasó hoy", () => {
    const c: Recordatorios = { ...apagados, entrenar: { activo: true, dias: [1], hora: "18:00" } };
    expect(agendaDeRecordatorios(c, { hoy: "2026-12-14", minutosAhora: 18 * 60 + 1, entrenoHoy: false, dias: 1 })).toEqual([]);
  });
  it("comidas en tres horarios, todos los días", () => {
    const c: Recordatorios = { ...apagados, comidas: { activo: true, horarios: ["09:00", "13:30", "21:00"] } };
    const a = agendaDeRecordatorios(c, { hoy: "2026-12-14", minutosAhora: 0, entrenoHoy: false, dias: 2 });
    expect(a).toHaveLength(6);
    expect(a[0]).toMatchObject({ tipo: "comida", fecha: "2026-12-14", hora: 9, minuto: 0 });
  });
  it("nunca pasa el tope de 60 notificaciones programadas", () => {
    const c: Recordatorios = { entrenar: { activo: true, dias: [1, 2, 3, 4, 5, 6, 7], hora: "07:00" }, comidas: { activo: true, horarios: ["09:00", "13:00", "21:00"] } };
    expect(agendaDeRecordatorios(c, { hoy: "2026-12-14", minutosAhora: 0, entrenoHoy: false }).length).toBeLessThanOrEqual(60);
  });
  it("valida días, horas y el máximo de horarios", () => {
    expect(MAX_HORARIOS_COMIDA).toBe(3);
    expect(validarRecordatorios({ ...apagados, comidas: { activo: true, horarios: ["09:00", "10:00", "11:00", "12:00"] } }).ok).toBe(false);
    expect(validarRecordatorios({ ...apagados, entrenar: { activo: true, dias: [], hora: "18:00" } }).ok).toBe(false);
    expect(validarRecordatorios({ ...apagados, entrenar: { activo: true, dias: [8], hora: "18:00" } }).ok).toBe(false);
    expect(validarRecordatorios({ ...apagados, entrenar: { activo: true, dias: [1], hora: "25:00" } }).ok).toBe(false);
    expect(validarRecordatorios({ ...apagados, comidas: { activo: true, horarios: ["09:00", "09:00"] } }).ok).toBe(false);
    expect(validarRecordatorios({ entrenar: { activo: true, dias: [1], hora: "18:00" }, comidas: { activo: true, horarios: ["09:00"] } }).ok).toBe(true);
  });
});

describe("resumen semanal", () => {
  const crudo = {
    semana: "2026-12-07", desde: "2026-12-07", hasta: "2026-12-13", entrenamientos: 4, volumenKg: 18240,
    anterior: { entrenamientos: 3, volumenKg: 16888.9 },
    nutricion: { diasRegistrados: 5, kcalPromedio: 2050, proteinasPromedio: 118, metaKcal: 2200, metaProteinasG: 110 },
  };
  it("valida lo que devuelve el servidor", () => {
    expect(resumenSemanalDesdeServidor(crudo).entrenamientos).toBe(4);
    expect(resumenSemanalDesdeServidor({ ...crudo, nutricion: null }).nutricion).toBeNull();
    expect(() => resumenSemanalDesdeServidor({ ...crudo, entrenamientos: "4" })).toThrow();
  });
  it("calcula las diferencias contra la semana anterior y contra la meta", () => {
    const p = presentarResumen(resumenSemanalDesdeServidor(crudo));
    expect(p.entrenamientos).toEqual({ valor: 4, diferencia: 1 });
    expect(p.volumen.porcentaje).toBe(8);
    expect(p.nutricion).toMatchObject({
      dias: 5, kcal: { promedio: 2050, meta: 2200, diferencia: -150 }, proteinas: { promedio: 118, meta: 110, cumplida: true },
    });
  });
  it("sin semana anterior no hay porcentaje, y sin meta no hay comparación", () => {
    const p = presentarResumen(resumenSemanalDesdeServidor({
      ...crudo, anterior: { entrenamientos: 0, volumenKg: 0 },
      nutricion: { diasRegistrados: 0, kcalPromedio: null, proteinasPromedio: null, metaKcal: null, metaProteinasG: null } }));
    expect(p.volumen.porcentaje).toBeNull();
    expect(p.nutricion).toMatchObject({ dias: 0, kcal: { promedio: null, meta: null, diferencia: null } });
  });
  it("navega entre semanas", () => {
    expect(semanaDelResumen("2026-12-07", -1)).toBe("2026-11-30");
    expect(semanaDelResumen("2026-12-07", 1)).toBe("2026-12-14");
  });
});
