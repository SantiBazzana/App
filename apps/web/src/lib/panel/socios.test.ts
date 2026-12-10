import { describe, expect, it } from "vitest";
import { codigoLegible, estadoDeInvitacion, filtrosDeSocios, nombreCompleto, urlDeSocios } from "./socios";
import { agruparEquipo, partirNombre, type PersonaDelEquipo } from "./equipo";

const SEDE = "6f1d2b8a-4c3e-4a1b-9d2e-1f0a2b3c4d5e";

describe("filtros de Socios desde la URL (C-36, design D3)", () => {
  it("sin parámetros: socios activos, página 1", () => {
    expect(filtrosDeSocios({})).toEqual({ vista: "socios", busqueda: "", sedeId: null, estado: "activa", pagina: 1 });
  });

  it("lee vista, búsqueda, sede, estado y página", () => {
    expect(filtrosDeSocios({ vista: "invitaciones", q: "  lucia ", sede: SEDE, estado: "todos", pagina: "3" })).toEqual({
      vista: "invitaciones",
      busqueda: "lucia",
      sedeId: SEDE,
      estado: "todos",
      pagina: 3,
    });
  });

  it("lo que no entiende vuelve al valor por defecto", () => {
    const f = filtrosDeSocios({ vista: "x", sede: "no-es-uuid", estado: "borrado", pagina: "-2", q: "a".repeat(300) });
    expect(f).toMatchObject({ vista: "socios", sedeId: null, estado: "activa", pagina: 1 });
    expect(f.busqueda).toHaveLength(100);
  });

  it("arma la URL sin los valores por defecto", () => {
    expect(urlDeSocios("norte", {})).toBe("/panel/norte/socios");
    expect(urlDeSocios("norte", { vista: "socios", estado: "activa", pagina: 1 })).toBe("/panel/norte/socios");
    expect(urlDeSocios("norte", { vista: "mostrador" })).toBe("/panel/norte/socios?vista=mostrador");
    expect(urlDeSocios("norte", { busqueda: "lu cía", sedeId: SEDE, estado: "baja", pagina: 2 })).toBe(
      `/panel/norte/socios?q=lu+c%C3%ADa&sede=${SEDE}&estado=baja&pagina=2`,
    );
  });
});

describe("textos de apoyo", () => {
  it("nombre completo con respaldo al email", () => {
    expect(nombreCompleto("Sofía", "Núñez", "x@ejemplo.test")).toBe("Sofía Núñez");
    expect(nombreCompleto(null, " ", "x@ejemplo.test")).toBe("x@ejemplo.test");
  });

  it("código de mostrador en grupos de 4", () => {
    expect(codigoLegible("H4TR82KD")).toBe("H4TR 82KD");
  });

  it("separa nombre y apellido para la cuenta nueva", () => {
    expect(partirNombre("  Laura   Prueba Gómez ")).toEqual({ nombre: "Laura", apellido: "Prueba Gómez" });
    expect(partirNombre("Laura")).toEqual({ nombre: "Laura", apellido: "" });
  });
});

describe("estado de una invitación pendiente", () => {
  const ahora = new Date("2026-12-09T12:00:00Z");
  const base = { email: "a@ejemplo.test", vence_en: "2026-12-20T00:00:00Z", enviada_en: "2026-12-08T00:00:00Z", error_envio: null };

  it("vencida, con error, sin enviar o pendiente", () => {
    expect(estadoDeInvitacion({ ...base, vence_en: "2026-12-09T11:59:59Z" }, ahora)).toBe("vencida");
    expect(estadoDeInvitacion({ ...base, error_envio: "rebotó" }, ahora)).toBe("error_envio");
    expect(estadoDeInvitacion({ ...base, enviada_en: null }, ahora)).toBe("sin_enviar");
    expect(estadoDeInvitacion(base, ahora)).toBe("pendiente");
    expect(estadoDeInvitacion({ ...base, email: null, enviada_en: null }, ahora)).toBe("pendiente");
  });
});

describe("equipo agrupado por rol", () => {
  const p = (nombre: string, rol: PersonaDelEquipo["rol"]): PersonaDelEquipo => ({
    membresiaId: nombre,
    usuarioId: nombre,
    nombre,
    email: `${nombre}@ejemplo.test`,
    rol,
    sedes: [],
    conContrasena: true,
  });

  it("jefes, admins y entrenadores, por nombre, sin grupos vacíos", () => {
    const g = agruparEquipo([p("Pedro", "entrenador"), p("Ana", "admin_sede"), p("Elena", "entrenador")]);
    expect(g.map((x) => x.rol)).toEqual(["admin_sede", "entrenador"]);
    expect(g[1]?.personas.map((x) => x.nombre)).toEqual(["Elena", "Pedro"]);
  });
});
