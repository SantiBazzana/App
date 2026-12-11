import { describe, expect, it } from "vitest";
import { accionesDeRutina, coincide, iniciales, nombreVisible, pestanasDeRutinas, puedeAsignar, puedeCrear, tipoDeRutina, type RutinaParaAcciones } from "./rutinas-acciones";

/** C-39 (tarea 2.1, design D5): qué acciones ve cada rol en cada rutina y qué pestañas tiene. */

const ELENA = "a0000000-0000-4000-8000-000000000008";
const EZEQUIEL = "a0000000-0000-4000-8000-000000000007";

const general: RutinaParaAcciones = { propietario: "plataforma", esPlantilla: true, usuarioId: null };
const delGimnasio: RutinaParaAcciones = { propietario: "gimnasio", esPlantilla: true, usuarioId: null };
const plantillaDeElena: RutinaParaAcciones = { propietario: "entrenador", esPlantilla: true, usuarioId: ELENA };
const paraAsignarDeElena: RutinaParaAcciones = { propietario: "entrenador", esPlantilla: false, usuarioId: ELENA };
const deSocio: RutinaParaAcciones = { propietario: "socio", esPlantilla: false, usuarioId: "a0000000-0000-4000-8000-000000000009" };

const NINGUNA = { editar: false, borrar: false, duplicar: false, asignar: false };

describe("tipoDeRutina", () => {
  it("distingue los cuatro tipos que muestra el panel", () => {
    expect(tipoDeRutina(general)).toBe("general");
    expect(tipoDeRutina(delGimnasio)).toBe("plantilla_gimnasio");
    expect(tipoDeRutina(plantillaDeElena)).toBe("plantilla_entrenador");
    expect(tipoDeRutina(paraAsignarDeElena)).toBe("para_asignar");
    expect(tipoDeRutina(deSocio)).toBeNull();
  });
});

describe("Requirement: Gestionar plantillas del gimnasio", () => {
  it("La administradora edita, duplica y borra; no asigna", () => {
    expect(accionesDeRutina(delGimnasio, ["admin_sede"], "x")).toEqual({ editar: true, borrar: true, duplicar: true, asignar: false });
  });

  it("El Jefe también", () => {
    expect(accionesDeRutina(delGimnasio, ["jefe_admin"], "x")).toEqual({ editar: true, borrar: true, duplicar: true, asignar: false });
  });

  it("La entrenadora la ve y la asigna o duplica, sin editarla ni borrarla", () => {
    expect(accionesDeRutina(delGimnasio, ["entrenador"], ELENA)).toEqual({ editar: false, borrar: false, duplicar: true, asignar: true });
  });
});

describe("Requirement: Gestionar rutinas del entrenador", () => {
  it("Sus plantillas: todo", () => {
    expect(accionesDeRutina(plantillaDeElena, ["entrenador"], ELENA)).toEqual({ editar: true, borrar: true, duplicar: true, asignar: true });
  });

  it("Sus rutinas para asignar: todo", () => {
    expect(accionesDeRutina(paraAsignarDeElena, ["entrenador"], ELENA)).toEqual({ editar: true, borrar: true, duplicar: true, asignar: true });
  });

  it("La plantilla de otro entrenador: asignar y duplicar, sin editar ni borrar", () => {
    expect(accionesDeRutina(plantillaDeElena, ["entrenador"], EZEQUIEL)).toEqual({ editar: false, borrar: false, duplicar: true, asignar: true });
  });

  it("La rutina para asignar de otro entrenador: nada", () => {
    expect(accionesDeRutina(paraAsignarDeElena, ["entrenador"], EZEQUIEL)).toEqual(NINGUNA);
  });

  it("La administradora no actúa sobre la rutina para asignar de un entrenador (solo la ve en Asignaciones)", () => {
    expect(accionesDeRutina(paraAsignarDeElena, ["admin_sede"], "x")).toEqual(NINGUNA);
  });

  it("La administradora puede duplicar la plantilla de un entrenador como plantilla del gimnasio", () => {
    expect(accionesDeRutina(plantillaDeElena, ["admin_sede"], "x")).toEqual({ editar: false, borrar: false, duplicar: true, asignar: false });
  });
});

describe("Plantillas generales", () => {
  it("Nadie del panel las edita ni las borra; el entrenador las asigna", () => {
    expect(accionesDeRutina(general, ["entrenador"], ELENA)).toEqual({ editar: false, borrar: false, duplicar: true, asignar: true });
    expect(accionesDeRutina(general, ["jefe_admin"], "x")).toEqual({ editar: false, borrar: false, duplicar: true, asignar: false });
  });
});

describe("Requirement: Secciones de Rutinas según el rol", () => {
  it("Rutinas propias de un socio: ninguna acción para nadie del staff", () => {
    expect(accionesDeRutina(deSocio, ["jefe_admin", "entrenador"], "x")).toEqual(NINGUNA);
  });

  it("Admin de sede que también es entrenador: la unión", () => {
    expect(accionesDeRutina(delGimnasio, ["admin_sede", "entrenador"], ELENA)).toEqual({ editar: true, borrar: true, duplicar: true, asignar: true });
  });

  it("Pestañas del entrenador", () => {
    expect(pestanasDeRutinas(["entrenador"])).toEqual(["mias", "gimnasio", "generales", "otros", "mis-asignaciones"]);
  });

  it("Pestañas de la administración", () => {
    expect(pestanasDeRutinas(["admin_sede"])).toEqual(["gimnasio", "generales", "asignaciones"]);
    expect(pestanasDeRutinas(["jefe_admin"])).toEqual(["gimnasio", "generales", "asignaciones"]);
  });

  it("Con los dos roles, la unión en orden", () => {
    expect(pestanasDeRutinas(["jefe_admin", "entrenador"])).toEqual(["mias", "gimnasio", "generales", "otros", "mis-asignaciones", "asignaciones"]);
  });
});

describe("Requirement: Permisos de las acciones de Rutinas", () => {
  it("Una entrenadora no guarda plantillas del gimnasio", () => {
    expect(puedeCrear("plantilla_gimnasio", ["entrenador"])).toBe(false);
    expect(puedeCrear("plantilla_entrenador", ["entrenador"])).toBe(true);
    expect(puedeCrear("para_asignar", ["entrenador"])).toBe(true);
  });

  it("Una administradora solo guarda plantillas del gimnasio", () => {
    expect(puedeCrear("plantilla_gimnasio", ["admin_sede"])).toBe(true);
    expect(puedeCrear("plantilla_entrenador", ["jefe_admin"])).toBe(false);
    expect(puedeCrear("para_asignar", ["admin_sede"])).toBe(false);
  });

  it("Solo el entrenador asigna (decisión del 2026-12-11)", () => {
    expect(puedeAsignar(["admin_sede"])).toBe(false);
    expect(puedeAsignar(["jefe_admin"])).toBe(false);
    expect(puedeAsignar(["entrenador"])).toBe(true);
    expect(puedeAsignar(["jefe_admin", "entrenador"])).toBe(true);
  });
});

describe("Nombre visible del socio (el mismo criterio que privado.nombre_visible)", () => {
  it("Nombre y la inicial del apellido", () => {
    expect(nombreVisible("Santiago", "pérez")).toBe("Santiago P.");
    expect(nombreVisible(" Ana ", null)).toBe("Ana");
    expect(nombreVisible("Ana", "  ")).toBe("Ana");
    expect(nombreVisible(null, "Pérez")).toBeNull();
  });

  it("Iniciales para el avatar", () => {
    expect(iniciales("Santiago P.")).toBe("SP");
    expect(iniciales("Ana")).toBe("A");
    expect(iniciales("María José Gómez")).toBe("MJ");
  });
});

describe("coincide: búsqueda sin acentos ni mayúsculas", () => {
  it("Encuentra por parte del texto", () => {
    expect(coincide("Jalón al pecho", "jalon")).toBe(true);
    expect(coincide("Jalón al pecho", "PECHO")).toBe(true);
    expect(coincide("Jalón al pecho", "remo")).toBe(false);
  });

  it("Busca en cualquiera de los textos y sin búsqueda coincide todo", () => {
    expect(coincide(["Santiago S.", "Plan de Santiago"], "plan")).toBe(true);
    expect(coincide("Lo que sea", "  ")).toBe(true);
  });
});
