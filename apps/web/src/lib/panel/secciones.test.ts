import { describe, expect, it } from "vitest";
import { ROLES_DE_STAFF, SECCIONES, puedeVer, rolPrincipal, seccionesVisibles, type RolDeStaff } from "./secciones";

const ids = (roles: readonly RolDeStaff[]) => seccionesVisibles(roles).map((s) => s.id);

describe("Requirement: Navegación por rol", () => {
  it("Entrenador: Inicio, Socios y Rutinas (los avisos son de la administración, PA-14)", () => {
    expect(ids(["entrenador"])).toEqual(["inicio", "socios", "rutinas"]);
  });

  it("Administradora de sede: todas salvo Marca", () => {
    const todas = SECCIONES.map((s) => s.id);
    expect(ids(["admin_sede"])).toEqual(todas.filter((id) => id !== "marca" && id !== "nutricion"));
  });

  it("Jefe de Administradores: todas, incluida Marca", () => {
    expect(ids(["jefe_admin"])).toEqual(SECCIONES.map((s) => s.id).filter((id) => id !== "nutricion"));
  });

  it("Admin de sede que también es entrenador: la unión, en el orden del mapa", () => {
    expect(ids(["entrenador", "admin_sede"])).toEqual(ids(["admin_sede"]));
  });

  it("Nutricionista: Inicio y Nutrición (C-55)", () => {
    expect(ids(["nutricionista"])).toEqual(["inicio", "nutricion"]);
  });

  it("Entrenadora y nutricionista: Inicio, Socios, Rutinas y Nutrición", () => {
    expect(ids(["entrenador", "nutricionista"])).toEqual(["inicio", "socios", "rutinas", "nutricion"]);
  });

  it("Sin roles de staff no ve ninguna sección", () => {
    expect(ids([])).toEqual([]);
  });

  it("Secciones con páginas: Inicio (C-35), Socios, Equipo y Sedes (C-36), Rutinas (C-39), Biblioteca (C-38), Desafíos (C-41), Métricas (C-42), Avisos (C-43) Marca (C-37) y Nutrición (C-55)", () => {
    const disponibles = SECCIONES.filter((s) => s.disponible).map((s) => s.id);
    expect(disponibles).toEqual(["inicio", "socios", "equipo", "sedes", "rutinas", "biblioteca", "desafios", "metricas", "avisos", "marca", "nutricion"]);
  });
});

describe("Requirement: Guarda por sección", () => {
  it.each<[RolDeStaff, string, boolean]>([
    ["entrenador", "marca", false],
    ["entrenador", "equipo", false],
    ["entrenador", "avisos", false],
    ["admin_sede", "avisos", true],
    ["jefe_admin", "avisos", true],
    ["entrenador", "socios", true],
    ["admin_sede", "marca", false],
    ["admin_sede", "metricas", true],
    ["jefe_admin", "marca", true],
    ["jefe_admin", "nutricion", false],
    ["nutricionista", "nutricion", true],
    ["nutricionista", "socios", false],
    ["nutricionista", "equipo", false],
  ])("%s → %s: %s", (rol, seccion, esperado) => {
    expect(puedeVer([rol], seccion)).toBe(esperado);
  });

  it("una sección desconocida no la ve nadie", () => {
    expect(puedeVer(["jefe_admin"], "no-existe")).toBe(false);
  });
});

describe("rolPrincipal", () => {
  it("jefe > admin de sede > entrenador", () => {
    expect(rolPrincipal(["entrenador", "admin_sede"])).toBe("admin_sede");
    expect(rolPrincipal(["entrenador", "jefe_admin", "admin_sede"])).toBe("jefe_admin");
    expect(rolPrincipal(["entrenador"])).toBe("entrenador");
    expect(rolPrincipal([])).toBeNull();
  });

  it("los roles de staff son cuatro", () => {
    expect([...ROLES_DE_STAFF]).toEqual(["jefe_admin", "admin_sede", "entrenador", "nutricionista"]);
  });
});
