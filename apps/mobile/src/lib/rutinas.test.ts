import {
  codigoDeErrorRutina,
  detalleDesdeFila,
  ErrorRutina,
  origenDeLaCopia,
  plantillasPorOrigen,
  primerNombre,
  resumenDesdeFila,
  seccionesMisRutinas,
  tipoDeRutina,
  type FilaDetalle,
  type FilaResumen,
  type ResumenRutina,
} from "./rutinas";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const fila = (extra: Partial<FilaResumen>): FilaResumen => ({
  id: "r1",
  propietario: "socio",
  gimnasio_id: "norte",
  autor_id: "yo",
  autor_nombre: null,
  es_plantilla: false,
  carpeta_id: null,
  nombre: "Torso",
  notas: null,
  orden: 0,
  origen_rutina_id: null,
  asignada: false,
  asignada_en: null,
  cantidad_ejercicios: 4,
  resumen: ["Press de banca", "Jalón al pecho"],
  actualizado_en: "2026-12-02T10:00:00Z",
  ...extra,
});

const r = (extra: Partial<FilaResumen>): ResumenRutina => resumenDesdeFila(fila(extra));

describe("Mapeo de las rutinas de la app", () => {
  it("pasa las columnas a camelCase", () => {
    expect(r({ autor_nombre: "Elena E." })).toMatchObject({
      id: "r1",
      propietario: "socio",
      autorId: "yo",
      autorNombre: "Elena E.",
      esPlantilla: false,
      cantidadEjercicios: 4,
      resumen: ["Press de banca", "Jalón al pecho"],
    });
  });

  it("primer nombre del autor para la etiqueta", () => {
    expect(primerNombre("Elena E.")).toBe("Elena");
    expect(primerNombre(null)).toBeNull();
  });
});

describe("Qué es cada rutina para el socio", () => {
  it("propia, asignada, plantilla o ajena", () => {
    expect(tipoDeRutina(r({}), "yo")).toBe("propia");
    expect(tipoDeRutina(r({ propietario: "entrenador", autor_id: "elena", asignada: true }), "yo")).toBe("asignada");
    expect(tipoDeRutina(r({ propietario: "plataforma", autor_id: null, es_plantilla: true }), "yo")).toBe("plantilla");
    expect(tipoDeRutina(r({ propietario: "entrenador", autor_id: "elena" }), "yo")).toBe("ajena");
    expect(tipoDeRutina(r({}), "otro")).toBe("ajena");
  });
});

describe("Mis rutinas (D1)", () => {
  const carpetas = [
    { id: "c2", nombre: "Verano", orden: 1 },
    { id: "c1", nombre: "Lunes y jueves", orden: 0 },
  ];

  it("asignadas primero, después las carpetas en orden y las rutinas sin carpeta", () => {
    const s = seccionesMisRutinas(
      [
        r({ id: "a", nombre: "Suelta", orden: 1 }),
        r({ id: "b", nombre: "En lunes", carpeta_id: "c1" }),
        r({ id: "c", propietario: "entrenador", autor_id: "elena", asignada: true, asignada_en: "2026-12-01T00:00:00Z" }),
        r({ id: "d", propietario: "plataforma", autor_id: null, es_plantilla: true }),
        r({ id: "e", nombre: "Primera", orden: 0 }),
      ],
      carpetas,
      "yo",
    );
    expect(s.asignadas.map((x) => x.id)).toEqual(["c"]);
    expect(s.carpetas.map((c) => [c.carpeta.id, c.rutinas.map((x) => x.id)])).toEqual([
      ["c1", ["b"]],
      ["c2", []],
    ]);
    expect(s.sueltas.map((x) => x.id)).toEqual(["e", "a"]);
    expect(s.vacio).toBe(false);
  });

  it("sin rutinas propias ni asignadas está vacío, aunque haya plantillas", () => {
    const s = seccionesMisRutinas([r({ propietario: "plataforma", autor_id: null, es_plantilla: true })], [], "yo");
    expect(s.vacio).toBe(true);
  });
});

describe("Explorar (D9)", () => {
  it("separa generales, del gimnasio y de entrenadores agrupadas por autor", () => {
    const p = plantillasPorOrigen([
      r({ id: "g", propietario: "plataforma", autor_id: null, es_plantilla: true }),
      r({ id: "c", propietario: "gimnasio", autor_id: null, es_plantilla: true }),
      r({ id: "e1", propietario: "entrenador", autor_id: "elena", autor_nombre: "Elena E.", es_plantilla: true }),
      r({ id: "z1", propietario: "entrenador", autor_id: "eze", autor_nombre: "Ezequiel E.", es_plantilla: true }),
      r({ id: "e2", propietario: "entrenador", autor_id: "elena", autor_nombre: "Elena E.", es_plantilla: true }),
      r({ id: "x", propietario: "entrenador", autor_id: "elena", asignada: true }),
      r({ id: "propia" }),
    ]);
    expect(p.generales.map((x) => x.id)).toEqual(["g"]);
    expect(p.delGimnasio.map((x) => x.id)).toEqual(["c"]);
    expect(p.deEntrenadores.map((g) => [g.autorNombre, g.rutinas.map((x) => x.id)])).toEqual([
      ["Elena E.", ["e1", "e2"]],
      ["Ezequiel E.", ["z1"]],
    ]);
  });
});

describe("Detalle de una rutina", () => {
  const detalle: FilaDetalle = {
    id: "r1",
    propietario: "socio",
    gimnasio_id: "norte",
    usuario_id: "yo",
    carpeta_id: "c1",
    nombre: "Torso",
    notas: "Martes",
    es_plantilla: false,
    origen_rutina_id: "p1",
    origen: { propietario: "plataforma" },
    ejercicio_de_rutina: [
      {
        id: "d2", ejercicio_id: "e2", orden: 2, grupo_superserie: null, series_objetivo: 3, peso_objetivo_kg: 60,
        reps_objetivo: null, reps_min: 8, reps_max: 12, duracion_objetivo_s: null, distancia_objetivo_m: null, descanso_s: 90, notas: null,
        ejercicio: { id: "e2", nombre: "Remo", tipo: "peso_reps", musculo_primario: "dorsales", media_path: null, borrado_en: "2026-12-01T00:00:00Z" },
      },
      {
        id: "d1", ejercicio_id: "e1", orden: 1, grupo_superserie: 1, series_objetivo: 4, peso_objetivo_kg: null,
        reps_objetivo: 10, reps_min: null, reps_max: null, duracion_objetivo_s: null, distancia_objetivo_m: null, descanso_s: null, notas: "Bajá lento",
        ejercicio: { id: "e1", nombre: "Press de banca", tipo: "peso_reps", musculo_primario: "pecho", media_path: null, borrado_en: null },
      },
    ],
  };

  it("ordena los ejercicios y marca los borrados de la biblioteca", () => {
    const d = detalleDesdeFila(detalle);
    expect(d.ejercicios.map((e) => e.ejercicio.nombre)).toEqual(["Press de banca", "Remo"]);
    expect(d.ejercicios[0]).toMatchObject({ grupoSuperserie: 1, repsObjetivo: 10, notas: "Bajá lento" });
    expect(d.ejercicios[1]).toMatchObject({ pesoObjetivoKg: 60, repsMin: 8, ejercicio: { borrado: true } });
    expect(d.origenPropietario).toBe("plataforma");
  });

  it("el peso que llega como texto (numeric) se lee como número", () => {
    const conTexto = { ...detalle, ejercicio_de_rutina: [{ ...detalle.ejercicio_de_rutina[0]!, peso_objetivo_kg: "62.5" }] };
    expect(detalleDesdeFila(conTexto).ejercicios[0]?.pesoObjetivoKg).toBe(62.5);
  });

  it("texto del origen de una copia", () => {
    expect(origenDeLaCopia("plataforma")).toBe("Copiada de una plantilla general");
    expect(origenDeLaCopia("gimnasio")).toBe("Copiada de una plantilla del gimnasio");
    expect(origenDeLaCopia("entrenador")).toBe("Copiada de una rutina de tu entrenador");
    expect(origenDeLaCopia("socio")).toBe("Copiada de una de tus rutinas");
    expect(origenDeLaCopia(null)).toBe("Copiada de otra rutina");
  });
});

describe("Errores", () => {
  it("traduce los errores de la base a códigos de la app", () => {
    expect(codigoDeErrorRutina({ code: "P0001", message: "CADENA_SUSPENDIDA" })).toBe("CADENA_SUSPENDIDA");
    expect(codigoDeErrorRutina({ code: "P0001", message: "RUTINA_INEXISTENTE" })).toBe("RUTINA_INEXISTENTE");
    expect(codigoDeErrorRutina({ code: "P0001", message: "EJERCICIO_NO_PERMITIDO" })).toBe("EJERCICIO_NO_PERMITIDO");
    expect(codigoDeErrorRutina({ code: "P0001", message: "DEMASIADOS_EJERCICIOS" })).toBe("DEMASIADOS_EJERCICIOS");
    expect(codigoDeErrorRutina({ code: "23514", message: "violates check constraint" })).toBe("DATOS_INVALIDOS");
    expect(codigoDeErrorRutina({ code: "42501", message: "permission denied" })).toBe("SIN_PERMISO");
    expect(codigoDeErrorRutina(new TypeError("Network request failed"))).toBe("SIN_CONEXION");
    expect(codigoDeErrorRutina(new ErrorRutina("RUTINA_INEXISTENTE"))).toBe("RUTINA_INEXISTENTE");
    expect(codigoDeErrorRutina("raro")).toBe("DESCONOCIDO");
  });
});
