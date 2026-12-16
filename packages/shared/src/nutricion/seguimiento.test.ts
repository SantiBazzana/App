import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { versionVigente, textoDeConsentimiento } from "../legal/textos.ts";
import { armarMensajePush } from "../notificaciones/index.ts";
import {
  cargaDeDietaSchema,
  comidaCargable,
  marcaDeDieta,
  miNutricionistaSchema,
  seccionesOfrecidas,
  type ItemDeDieta,
} from "./dietas.ts";

const item = (alimentoId: string | null) => ({ alimentoId }) as ItemDeDieta;

describe("cargar la dieta al diario (C-55b)", () => {
  it("una comida se puede cargar si tiene algún alimento del catálogo", () => {
    expect(comidaCargable([item(null), item("a")])).toBe(true);
    expect(comidaCargable([item(null)])).toBe(false);
    expect(comidaCargable([])).toBe(false);
  });

  it("marca lo que vino de la dieta y si se cambió", () => {
    expect(marcaDeDieta({ origen: "dieta", gramos: 200, gramosDieta: 200 })).toBe("dieta");
    expect(marcaDeDieta({ origen: "dieta", gramos: 150, gramosDieta: 200 })).toBe("con_cambios");
    expect(marcaDeDieta({ origen: "manual", gramos: 150, gramosDieta: null })).toBeNull();
  });

  it("lee lo que devuelve la base al cargar", () => {
    const ok = { resultado: "OK", cargaId: "f7200000-0000-4000-8000-000000000001", cargados: 2, salteados: ["Ensalada"] };
    expect(cargaDeDietaSchema.parse(ok)).toEqual(ok);
    expect(cargaDeDietaSchema.parse({ resultado: "YA_CARGADA", cargadaEn: "2026-12-16T13:10:00Z" }).resultado).toBe("YA_CARGADA");
    expect(cargaDeDietaSchema.safeParse({ resultado: "OK" }).success).toBe(false);
  });
});

describe("qué le comparte el socio a su nutricionista (C-55b)", () => {
  const ids = (s: ReturnType<typeof seccionesOfrecidas>) => s.map((x) => [x.seccion, x.habilitada]);

  it("un mayor con medidas activas puede prender las cuatro", () => {
    expect(ids(seccionesOfrecidas({ esMenor: false, conMedidas: true }))).toEqual([
      ["fotos", true], ["peso", true], ["medidas", true], ["fotos_progreso", true],
    ]);
  });

  it("sin el consentimiento de medidas, medidas y fotos de progreso quedan apagadas", () => {
    expect(ids(seccionesOfrecidas({ esMenor: false, conMedidas: false }))).toEqual([
      ["fotos", true], ["peso", true], ["medidas", false], ["fotos_progreso", false],
    ]);
  });

  it("a un menor no se le ofrecen las fotos de progreso", () => {
    expect(seccionesOfrecidas({ esMenor: true, conMedidas: true }).map((x) => x.seccion)).toEqual(["fotos", "peso", "medidas"]);
  });

  it("una respuesta guardada de antes del cambio se lee sin secciones", () => {
    const r = miNutricionistaSchema.parse({
      disponibles: 1,
      vinculo: { nutricionistaId: "f0000000-0000-4000-8000-000000000711", nombre: "Lucía", apellido: null, sedes: [], desde: "x", ultimoAcceso: null, atiende: true },
    });
    expect(r.vinculo?.secciones).toEqual([]);
    expect(r.vinculo?.deficitHabilitadoEn).toBeNull();
  });
});

describe("texto y aviso (C-55b)", () => {
  it("el texto nombra lo opcional y su versión es la que exige la base", () => {
    const t = textoDeConsentimiento("compartir_nutricionista");
    expect(t.detalle.join(" ")).toMatch(/fotos de tus platos, tu peso, tus medidas y tus fotos de progreso/);
    expect(t.detalle.join(" ")).toMatch(/bajar grasa/);
    const sql = readFileSync(new URL("../../../../supabase/migrations/20270118110000_dieta_al_diario_seguimiento.sql", import.meta.url), "utf8");
    expect(sql).toContain(`select '${versionVigente("compartir_nutricionista")}'::text`);
  });

  it("el aviso de «bajar grasa» no dice de qué se trata", () => {
    const m = armarMensajePush({
      notificacionId: "00000000-0000-4000-8000-000000000001", expoToken: "ExponentPushToken[a]", tipo: "deficit_nutricionista",
      avisoTitulo: null, avisoCuerpo: null, autorNombre: null, referenciaId: "00000000-0000-4000-8000-000000000009",
    });
    expect(m.title).toBe("Tu nutricionista cambió tus objetivos");
    expect(`${m.title} ${m.body}`).not.toMatch(/\d|grasa|kcal|@/i);
  });
});
