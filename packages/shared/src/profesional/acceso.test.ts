import { describe, expect, it } from "vitest";
import {
  accesoDeSocioSchema,
  diarioLeidoSchema,
  estadoDeAcceso,
  invitacionVistaSchema,
  metaProfesionalSchema,
  misProfesionalesSchema,
  pedidoInvitacionSchema,
  resumenDeAcceso,
  urlDeInvitacion,
} from "./acceso";

const pedido = {
  email: "nutri@ejemplo.test",
  secciones: ["comidas", "fotos", "medidas"],
  historialDesde: "2026-10-01",
  puedeEditarMetas: true,
  dias: 90,
};

describe("pedidoInvitacionSchema", () => {
  const vale = (cambios: object, menor = false) =>
    pedidoInvitacionSchema("2026-12-15", menor).safeParse({ ...pedido, ...cambios }).success;

  it("acepta un pedido dentro de las reglas", () => expect(vale({})).toBe(true));
  it("normaliza el email", () => {
    const r = pedidoInvitacionSchema("2026-12-15", false).parse({ ...pedido, email: "  Nutri@Ejemplo.TEST " });
    expect(r.email).toBe("nutri@ejemplo.test");
  });
  it.each([
    ["sin secciones", { secciones: [] }],
    ["fotos de platos sin comidas", { secciones: ["fotos"] }],
    ["sección desconocida", { secciones: ["comidas", "notas"] }],
    ["duración que no es 30, 90 o 180", { dias: 60 }],
    ["historial en el futuro", { historialDesde: "2026-12-16" }],
    ["email sin arroba", { email: "nutri" }],
    ["fecha que no existe", { historialDesde: "2026-02-30" }],
  ])("rechaza %s", (_, cambios) => expect(vale(cambios)).toBe(false));

  it("un menor no comparte fotos de progreso, pero sí medidas", () => {
    expect(vale({ secciones: ["comidas", "medidas", "fotos_progreso"] }, true)).toBe(false);
    expect(vale({ secciones: ["comidas", "medidas"] }, true)).toBe(true);
    expect(vale({ secciones: ["comidas", "medidas", "fotos_progreso"] }, false)).toBe(true);
  });
});

describe("estadoDeAcceso", () => {
  const ahora = new Date("2026-12-15T12:00:00Z");
  it("revocado gana sobre vencido", () =>
    expect(estadoDeAcceso({ venceEn: "2026-12-01T00:00:00Z", revocadoEn: "2026-11-30T00:00:00Z" }, ahora)).toBe("revocado"));
  it("vencido en el instante del vencimiento", () =>
    expect(estadoDeAcceso({ venceEn: "2026-12-15T12:00:00Z", revocadoEn: null }, ahora)).toBe("vencido"));
  it("vigente", () => expect(estadoDeAcceso({ venceEn: "2027-03-13T00:00:00Z", revocadoEn: null }, ahora)).toBe("vigente"));
});

describe("resumenDeAcceso", () => {
  it("dice qué verá, si edita metas y hasta cuándo, en español rioplatense", () => {
    const r = resumenDeAcceso({ secciones: ["comidas", "fotos", "medidas"], puedeEditarMetas: true, historialDesde: "2026-10-01" });
    expect(r.ve).toBe("comidas y agua, fotos de platos y medidas corporales");
    expect(r.puede).toBe("editar tus metas");
    expect(r.historial).toBe("01/10/2026");
  });
  it("sin permiso de edición solo mira", () =>
    expect(resumenDeAcceso({ secciones: ["peso"], puedeEditarMetas: false, historialDesde: "2026-10-01" }).puede).toBe("solo mirar"));
});

it("arma el enlace de la invitación sin barras repetidas", () =>
  expect(urlDeInvitacion("https://app.ejemplo.test/", "abc")).toBe("https://app.ejemplo.test/profesional/invitacion/abc"));

describe("respuestas de la base", () => {
  const base = {
    resultado: "OK",
    accesoId: "c0000000-0000-4000-8000-000000000001",
    gimnasioId: "b0000000-0000-4000-8000-000000000001",
    cadena: "Cadena Norte",
    nombre: "Ana Ejemplo",
    desde: "2026-12-01",
    hasta: "2026-12-15",
    venceEn: "2027-03-13T00:00:00+00:00",
    secciones: ["comidas", "medidas"],
    puedeEditarMetas: true,
    esMenor: false,
    deficitHabilitado: false,
    cadenaActiva: true,
  };

  it("lee un diario con medidas y metas con origen", () => {
    const r = diarioLeidoSchema.parse({
      ...base,
      metas: [
        { vigenteDesde: "2026-12-01", tipoDia: "todos", kcal: 2100, proteinasG: 130, carbohidratosG: 240, grasasG: 65, aguaMl: null, objetivo: "mantener", origen: "profesional" },
      ],
      medidas: [{ fecha: "2026-12-14", pesoKg: 67.3, grasaPct: null, cinturaCm: 74, caderaCm: null, brazoCm: null, piernaCm: null, zonas: [{ nombre: "Muslo", tipo: "perimetro", valor: 55 }] }],
    });
    expect(r.resultado === "OK" && r.medidas?.[0]?.zonas[0]?.nombre).toBe("Muslo");
  });
  it("lee el no disponible", () => expect(diarioLeidoSchema.parse({ resultado: "NO_DISPONIBLE" }).resultado).toBe("NO_DISPONIBLE"));
  it("rechaza una sección que no existe", () =>
    expect(diarioLeidoSchema.safeParse({ ...base, secciones: ["notas"] }).success).toBe(false));

  it("lee la lista del socio", () => {
    const r = misProfesionalesSchema.parse({
      invitaciones: [{ id: "c0000000-0000-4000-8000-000000000002", email: "a@ejemplo.test", secciones: ["comidas"], historialDesde: "2026-10-01", puedeEditarMetas: false, dias: 90, venceEn: "2026-12-22T00:00:00+00:00", enviadaEn: null, vencida: false }],
      accesos: [],
    });
    expect(r.invitaciones[0]?.enviadaEn).toBeNull();
  });
  it("lee la lista del profesional", () =>
    expect(
      accesoDeSocioSchema.parse({ accesoId: base.accesoId, gimnasioId: base.gimnasioId, cadena: "Cadena Norte", nombre: "Ana Ejemplo", secciones: ["comidas"], venceEn: base.venceEn, revocadoEn: null, puedeEditarMetas: false, esMenor: false, vigente: true }).vigente,
    ).toBe(true));
});

describe("metaProfesionalSchema", () => {
  const meta = { tipoDia: "todos", kcal: 2100, proteinasG: 130, carbohidratosG: 240, grasasG: 65, aguaMl: 2500 };
  const vale = (cambios: object) => metaProfesionalSchema.safeParse({ objetivo: "mantener", metas: [meta], ...cambios }).success;
  it("acepta una meta para todos los días", () => expect(vale({})).toBe(true));
  it("acepta el par entreno y descanso", () =>
    expect(vale({ metas: [{ ...meta, tipoDia: "entreno" }, { ...meta, tipoDia: "descanso" }] })).toBe(true));
  it.each([
    ["solo entreno", { metas: [{ ...meta, tipoDia: "entreno" }] }],
    ["calorías fuera de rango", { metas: [{ ...meta, kcal: 100 }] }],
    ["objetivo desconocido", { objetivo: "volumen" }],
    ["sin metas", { metas: [] }],
  ])("rechaza %s", (_, cambios) => expect(vale(cambios)).toBe(false));
});

describe("invitacionVistaSchema", () => {
  it("lee lo que se le muestra al invitado y el no disponible", () => {
    expect(
      invitacionVistaSchema.parse({ resultado: "OK", cadena: "Cadena Norte", nombre: null, secciones: ["comidas"], historialDesde: "2026-10-01", puedeEditarMetas: false, dias: 90, venceEn: "2026-12-22T00:00:00+00:00" }).resultado,
    ).toBe("OK");
    expect(invitacionVistaSchema.parse({ resultado: "NO_DISPONIBLE" }).resultado).toBe("NO_DISPONIBLE");
  });
});
