import type { Supabase } from "@/lib/invitaciones/nucleo";
import { describe, expect, it, vi } from "vitest";
import { alcanceDeAviso, avisosDelPanel, enviarAviso, restantesHoy } from "./avisos";

/** Servicio de la sección Avisos (C-43): valida lo que sale y lo que vuelve; las reglas las prueban pgTAP 565 y 570. */

const GIMNASIO = "b0000000-0000-4000-8000-000000000001";
const SEDE = "c0000000-0000-4000-8000-000000000001";

function cliente(respuestas: Record<string, { data?: unknown; error?: { code?: string; message?: string } | null }>) {
  const rpc = vi.fn(async (nombre: string) => ({ data: null, error: null, ...respuestas[nombre] }));
  return { supabase: { rpc } as unknown as Supabase, rpc };
}

describe("avisosDelPanel", () => {
  it("valida el historial que manda la base", async () => {
    const { supabase } = cliente({
      avisos_del_panel: {
        data: [
          { id: "e4300000-0000-4000-8000-000000000001", titulo: "A", cuerpo: "B", sede_id: null, sede_nombre: null, solo_en_riesgo: false, autor_nombre: "Julián", autor_apellido: "Jefe", creado_en: "2026-12-11T13:12:00Z", destinatarios: 96 },
        ],
      },
    });
    const filas = await avisosDelPanel(supabase, GIMNASIO);
    expect(filas[0]?.destinatarios).toBe(96);
  });
  it("una respuesta rara es un error, no datos a medias", async () => {
    const { supabase } = cliente({ avisos_del_panel: { data: [{ id: "no" }] } });
    await expect(avisosDelPanel(supabase, GIMNASIO)).rejects.toThrow();
  });
});

describe("restantesHoy y alcance", () => {
  it("devuelven números", async () => {
    const { supabase, rpc } = cliente({ avisos_restantes_hoy: { data: 4 }, alcance_de_aviso: { data: "23" } });
    expect(await restantesHoy(supabase, GIMNASIO)).toBe(4);
    expect(await alcanceDeAviso(supabase, GIMNASIO, SEDE, true)).toBe(23);
    expect(rpc).toHaveBeenCalledWith("alcance_de_aviso", { p_gimnasio: GIMNASIO, p_sede: SEDE, p_solo_en_riesgo: true });
  });
  it("toda la cadena va sin sede", async () => {
    const { supabase, rpc } = cliente({ alcance_de_aviso: { data: 168 } });
    await alcanceDeAviso(supabase, GIMNASIO, null, false);
    expect(rpc).toHaveBeenCalledWith("alcance_de_aviso", { p_gimnasio: GIMNASIO, p_solo_en_riesgo: false });
  });
  it("un permiso faltante sale como SIN_PERMISO", async () => {
    const { supabase } = cliente({ alcance_de_aviso: { error: { code: "42501", message: "x" } } });
    await expect(alcanceDeAviso(supabase, GIMNASIO, null, false)).rejects.toThrow("SIN_PERMISO");
  });
});

describe("enviarAviso", () => {
  const entrada = { sedeId: SEDE, soloEnRiesgo: false, titulo: "  Horarios  ", cuerpo: "Cerramos a las 18" };
  it("recorta y manda a la base", async () => {
    const { supabase, rpc } = cliente({ crear_aviso: { data: { id: "e4300000-0000-4000-8000-000000000002", destinatarios: 96 } } });
    const r = await enviarAviso(supabase, GIMNASIO, entrada);
    expect(r).toEqual({ ok: true, id: "e4300000-0000-4000-8000-000000000002", destinatarios: 96 });
    expect(rpc).toHaveBeenCalledWith("crear_aviso", { p_gimnasio: GIMNASIO, p_sede: SEDE, p_solo_en_riesgo: false, p_titulo: "Horarios", p_cuerpo: "Cerramos a las 18" });
  });
  it("no llama a la base con un título vacío o pasado de largo", async () => {
    const { supabase, rpc } = cliente({});
    expect(await enviarAviso(supabase, GIMNASIO, { ...entrada, titulo: " " })).toEqual({ ok: false, error: "VACIO" });
    expect(await enviarAviso(supabase, GIMNASIO, { ...entrada, titulo: "t".repeat(61) })).toEqual({ ok: false, error: "TITULO_LARGO" });
    expect(await enviarAviso(supabase, GIMNASIO, { ...entrada, cuerpo: "c".repeat(301) })).toEqual({ ok: false, error: "TEXTO_LARGO" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("el límite diario y los destinatarios vacíos llegan como códigos", async () => {
    const limite = cliente({ crear_aviso: { error: { code: "P0001", message: "LIMITE_DIARIO" } } });
    await expect(enviarAviso(limite.supabase, GIMNASIO, entrada)).rejects.toThrow("LIMITE_DIARIO");
    const vacio = cliente({ crear_aviso: { error: { code: "P0001", message: "SIN_DESTINATARIOS" } } });
    await expect(enviarAviso(vacio.supabase, GIMNASIO, entrada)).rejects.toThrow("SIN_DESTINATARIOS");
  });
});
