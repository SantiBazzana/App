import { describe, expect, it } from "vitest";
import type { ContextoDelPanel } from "./contexto";
import { exigirSeccion, permisoDeSeccion, rutaSuspendida } from "./guardas";
import { SECCIONES, type RolDeStaff } from "./secciones";

function contexto(roles: RolDeStaff[]): ContextoDelPanel {
  return {
    acceso: "ok",
    cadena: { id: "n", slug: "norte", nombre: "Norte", colorAcento: null, logoUrl: null },
    roles,
    sedes: [],
    persona: { id: "p", email: "p@ejemplo.test", nombre: "P", esSuperadmin: false, tema: "oscuro" },
    cadenas: [],
  };
}

const ESPERADO: Record<RolDeStaff, string[]> = {
  jefe_admin: SECCIONES.map((s) => s.id).filter((id) => id !== "nutricion"),
  admin_sede: SECCIONES.map((s) => s.id).filter((id) => id !== "marca" && id !== "nutricion"),
  entrenador: ["inicio", "socios", "rutinas"],
  nutricionista: ["inicio", "nutricion"],
};

describe("Requirement: Guarda por sección", () => {
  for (const [rol, permitidas] of Object.entries(ESPERADO) as [RolDeStaff, string[]][]) {
    for (const s of SECCIONES) {
      const ok = permitidas.includes(s.id);
      it(`${rol} → ${s.id}: ${ok ? "pasa" : "SIN_PERMISO"}`, () => {
        expect(permisoDeSeccion(contexto([rol]), s.id)).toEqual(ok ? { ok: true } : { ok: false, codigo: "SIN_PERMISO" });
      });
    }
  }

  it("sin acceso a la cadena o cadena suspendida → SIN_PERMISO", () => {
    expect(permisoDeSeccion({ acceso: "prohibido" }, "inicio")).toEqual({ ok: false, codigo: "SIN_PERMISO" });
    const ok = contexto(["jefe_admin"]);
    if (ok.acceso !== "ok") throw new Error();
    expect(permisoDeSeccion({ acceso: "suspendida", cadena: ok.cadena, persona: ok.persona }, "inicio")).toEqual({
      ok: false,
      codigo: "SIN_PERMISO",
    });
  });

  it("Sección ajena a su rol: la página corta con 403 (forbidden)", () => {
    expect(() => exigirSeccion(contexto(["entrenador"]), "marca")).toThrow();
  });

  it("Cadena suspendida: la página lleva al aviso", () => {
    const ok = contexto(["jefe_admin"]);
    if (ok.acceso !== "ok") throw new Error();
    expect(() => exigirSeccion({ acceso: "suspendida", cadena: ok.cadena, persona: ok.persona }, "inicio")).toThrow(/NEXT_REDIRECT/);
    expect(rutaSuspendida("norte")).toBe("/panel/norte/suspendida");
  });

  it("con permiso, la página recibe el contexto", () => {
    const ctx = contexto(["jefe_admin"]);
    expect(exigirSeccion(ctx, "marca")).toBe(ctx);
  });
});
