import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  aliasSchema,
  CLAVES_LOGRO,
  desafiosDelPanelDesdeServidor,
  desafiosDeLaAppDesdeServidor,
  diasQueFaltan,
  misLogrosDesdeServidor,
  objetivoMaximo,
  rankingDesdeServidor,
  rankingPanelDesdeServidor,
  validarDesafio,
  type DesafioEntrada,
} from ".";

const HOY = "2026-12-12";
const base: DesafioEntrada = {
  titulo: "Enero en movimiento",
  descripcion: "",
  tipo: "cantidad_entrenamientos",
  ejercicioId: null,
  objetivo: "16",
  inicio: "2027-01-01",
  fin: "2027-01-31",
  rankingVisible: true,
};
const errores = (cambios: Partial<DesafioEntrada>, hoy: string | null = HOY) => {
  const r = validarDesafio({ ...base, ...cambios }, hoy);
  return r.ok ? {} : r.errores;
};

describe("validarDesafio", () => {
  it("acepta un desafío válido y normaliza sus datos", () => {
    const r = validarDesafio({ ...base, titulo: "  Enero en movimiento ", descripcion: "   " }, HOY);
    expect(r.ok && r.datos).toEqual({
      titulo: "Enero en movimiento",
      descripcion: null,
      tipo: "cantidad_entrenamientos",
      ejercicioId: null,
      objetivo: 16,
      inicio: "2027-01-01",
      fin: "2027-01-31",
      rankingVisible: true,
    });
  });

  it("título y descripción", () => {
    expect(errores({ titulo: "ab" }).titulo).toEqual({ codigo: "titulo" });
    expect(errores({ descripcion: "x".repeat(301) }).descripcion).toEqual({ codigo: "descripcion" });
  });

  it("los kilos necesitan ejercicio; los demás tipos lo descartan", () => {
    expect(errores({ tipo: "volumen_ejercicio", objetivo: "20000" }).ejercicioId).toEqual({ codigo: "ejercicio" });
    const r = validarDesafio({ ...base, ejercicioId: "f1000000-0000-4000-8000-000000000001" }, HOY);
    expect(r.ok && r.datos.ejercicioId).toBeNull();
  });

  it("dura de 7 a 31 días", () => {
    expect(errores({ fin: "2027-01-06" }).fin).toEqual({ codigo: "duracion_corta", n: 6 });
    expect(errores({ fin: "2027-02-14" }).fin).toEqual({ codigo: "duracion_larga", n: 45 });
    expect(errores({ fin: "2027-01-07", objetivo: "7" })).toEqual({});
    expect(errores({ fin: "2026-12-20" }).fin).toEqual({ codigo: "fin_anterior" });
  });

  it("no empieza antes de hoy (al editar sin cambiar las reglas no se revisa)", () => {
    const pasado = { inicio: "2026-12-11", fin: "2026-12-31" };
    expect(errores(pasado).inicio).toEqual({ codigo: "inicio_pasado" });
    expect(errores(pasado, null)).toEqual({});
  });

  it("fechas vacías o imposibles", () => {
    expect(errores({ inicio: "" }).inicio).toEqual({ codigo: "fecha" });
    expect(errores({ fin: "2027-02-30" }).fin).toEqual({ codigo: "fecha" });
  });

  it("el objetivo tiene que poder alcanzarse", () => {
    expect(errores({ objetivo: "" }).objetivo).toEqual({ codigo: "objetivo" });
    expect(errores({ objetivo: "0" }).objetivo).toEqual({ codigo: "objetivo" });
    expect(errores({ objetivo: "2,5" }).objetivo).toEqual({ codigo: "objetivo_entero" });
    expect(errores({ objetivo: "35" }).objetivo).toEqual({ codigo: "objetivo_maximo", n: 31 });
    expect(errores({ tipo: "racha", objetivo: "6" }).objetivo).toEqual({ codigo: "objetivo_maximo", n: 5 });
    const kilos = validarDesafio(
      { ...base, tipo: "volumen_ejercicio", ejercicioId: "f1000000-0000-4000-8000-000000000001", objetivo: "2500,5" },
      HOY,
    );
    expect(kilos.ok && kilos.datos.objetivo).toBe(2500.5);
  });
});

describe("objetivo escrito como en es-AR", () => {
  const kilos = (objetivo: string) => {
    const r = validarDesafio(
      { ...base, tipo: "volumen_ejercicio", ejercicioId: "f1000000-0000-4000-8000-000000000001", objetivo },
      HOY,
    );
    return r.ok ? r.datos.objetivo : null;
  };

  it("el punto separa miles y la coma, decimales", () => {
    expect(kilos("20.000")).toBe(20000);
    expect(kilos("1.250,5")).toBe(1250.5);
    expect(kilos("2.5")).toBe(2.5);
    expect(kilos("veinte")).toBeNull();
  });
});

describe("cuentas de fechas", () => {
  it("objetivo máximo según el tipo", () => {
    expect(objetivoMaximo("cantidad_entrenamientos", "2027-01-01", "2027-01-31")).toBe(31);
    expect(objetivoMaximo("racha", "2027-01-01", "2027-01-31")).toBe(5);
    expect(objetivoMaximo("volumen_ejercicio", "2027-01-01", "2027-01-31")).toBeNull();
  });

  it("días que faltan, contando hoy", () => {
    expect(diasQueFaltan("2026-12-12", "2026-12-31")).toBe(19);
    expect(diasQueFaltan("2026-12-31", "2026-12-31")).toBe(0);
  });
});

describe("alias", () => {
  it("recorta y acepta letras con acento, números y . - _", () => {
    expect(aliasSchema.parse("  Ñandú 77_x.- ")).toBe("Ñandú 77_x.-");
  });
  it("rechaza emails, demasiado corto o largo", () => {
    for (const malo of ["yo@ejemplo.test", "ab", "a".repeat(21), "😀😀😀"]) {
      expect(aliasSchema.safeParse(malo).success).toBe(false);
    }
  });
});

describe("catálogo de logros", () => {
  it("las claves son las de la migración, en el mismo orden", () => {
    const sql = readFileSync(
      new URL("../../../../supabase/migrations/20261229120000_desafios_logros.sql", import.meta.url),
      "utf8",
    );
    const claves = [...sql.matchAll(/^ {2}\('(\w+)', '(?:entrenamientos|records|racha|desafios)', \d+, \d+\)/gm)].map(
      (m) => m[1],
    );
    expect(claves).toEqual(CLAVES_LOGRO);
  });
});

const fila = {
  id: "d1",
  titulo: "20 toneladas",
  descripcion: null,
  tipo: "volumen_ejercicio",
  ejercicioId: "e1",
  ejercicioNombre: "Press de banca",
  objetivo: 20000,
  inicio: "2026-12-01",
  fin: "2026-12-31",
  rankingVisible: true,
  estado: "en_curso",
};

describe("respuestas del servidor", () => {
  it("lista de la app", () => {
    const r = desafiosDeLaAppDesdeServidor({
      hoy: HOY,
      ultimoAlias: null,
      desafios: [
        { ...fila, participantes: 3, participa: false, progreso: null, posicion: null, alias: null, aliasOculto: false },
      ],
    });
    expect(r.desafios[0]?.participa).toBe(false);
    expect(() => desafiosDeLaAppDesdeServidor({ hoy: HOY, desafios: [{}] })).toThrow();
  });

  it("lista del panel", () => {
    const r = desafiosDelPanelDesdeServidor({
      hoy: HOY,
      desafios: [{ ...fila, participantes: 0, cumplieron: 0, mejor: null, bloqueado: true }],
    });
    expect(r.desafios[0]?.bloqueado).toBe(true);
  });

  it("rankings: bigint y numeric pueden llegar como texto", () => {
    expect(rankingDesdeServidor([{ posicion: "1", alias: null, progreso: "12", es_propia: true }])).toEqual([
      { posicion: 1, alias: null, progreso: 12, esPropia: true },
    ]);
    expect(
      rankingPanelDesdeServidor([{ participacion: "p1", posicion: 1, alias: "La Topo", progreso: 9, total: "38" }]),
    ).toEqual([{ participacion: "p1", posicion: 1, alias: "La Topo", progreso: 9, total: 38 }]);
  });

  it("logros", () => {
    expect(
      misLogrosDesdeServidor([
        {
          clave: "sesiones_50",
          metrica: "entrenamientos",
          umbral: 50,
          orden: 3,
          avance: "37",
          obtenido_en: null,
          visto_en: null,
        },
      ]),
    ).toEqual([
      { clave: "sesiones_50", metrica: "entrenamientos", umbral: 50, avance: 37, obtenidoEn: null, vistoEn: null },
    ]);
  });

  it("un logro que la app todavía no conoce se ignora", () => {
    const nuevo = { clave: "otro", metrica: "racha", umbral: 99, orden: 11, avance: 0, obtenido_en: null, visto_en: null };
    expect(misLogrosDesdeServidor([nuevo])).toEqual([]);
  });
});
