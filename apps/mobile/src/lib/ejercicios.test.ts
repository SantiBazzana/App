import {
  aColumnas,
  codigoDeError,
  desdeFila,
  esAccionPropia,
  parametrosDeBusqueda,
  redimension,
  rutaDeFoto,
  TAMANIO_PAGINA,
  type FilaEjercicio,
} from "./ejercicios";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const fila: FilaEjercicio = {
  id: "e1",
  ambito: "personal",
  gimnasio_id: "g1",
  usuario_id: "u1",
  nombre: "Remo a una mano",
  equipamiento: "mancuerna",
  musculo_primario: "dorsales",
  musculos_secundarios: ["biceps"],
  tipo: "peso_reps",
  instrucciones: "Apoyá la rodilla.",
  errores_comunes: null,
  media_path: "g1/u1/foto.jpg",
  duplicado_de: "e0",
};

describe("Mapeo de filas", () => {
  it("pasa las columnas a camelCase", () => {
    expect(desdeFila(fila)).toEqual({
      id: "e1",
      ambito: "personal",
      gimnasioId: "g1",
      usuarioId: "u1",
      nombre: "Remo a una mano",
      equipamiento: "mancuerna",
      musculoPrimario: "dorsales",
      musculosSecundarios: ["biceps"],
      tipo: "peso_reps",
      instrucciones: "Apoyá la rodilla.",
      erroresComunes: null,
      mediaPath: "g1/u1/foto.jpg",
      duplicadoDe: "e0",
    });
  });

  it("pasa los datos del formulario a columnas, sin valor como null", () => {
    expect(
      aColumnas({
        nombre: "Hip thrust",
        equipamiento: "barra",
        musculoPrimario: "gluteos",
        musculosSecundarios: [],
        tipo: "peso_reps",
        instrucciones: undefined,
        erroresComunes: "Hiperextender la espalda.",
      }),
    ).toEqual({
      nombre: "Hip thrust",
      equipamiento: "barra",
      musculo_primario: "gluteos",
      musculos_secundarios: [],
      tipo: "peso_reps",
      instrucciones: null,
      errores_comunes: "Hiperextender la espalda.",
    });
  });
});

describe("Parámetros de buscar_ejercicios", () => {
  it("primera página sin texto ni filtros", () => {
    expect(parametrosDeBusqueda({ gimnasioId: "g1", texto: "  ", equipamientos: [], musculos: [] }, 0)).toEqual({
      p_gimnasio: "g1",
      p_texto: undefined,
      p_equipamientos: undefined,
      p_musculos: undefined,
      p_limite: TAMANIO_PAGINA,
      p_desde: 0,
    });
  });

  it("segunda página con texto recortado y filtros", () => {
    expect(
      parametrosDeBusqueda({ gimnasioId: "g1", texto: " bíceps ", equipamientos: ["mancuerna"], musculos: ["biceps", "antebrazos"] }, 2),
    ).toEqual({
      p_gimnasio: "g1",
      p_texto: "bíceps",
      p_equipamientos: ["mancuerna"],
      p_musculos: ["biceps", "antebrazos"],
      p_limite: TAMANIO_PAGINA,
      p_desde: 2 * TAMANIO_PAGINA,
    });
  });
});

describe("Traducción de errores", () => {
  it("nombre repetido", () => {
    expect(codigoDeError({ code: "23505", message: "duplicate key value violates unique constraint" })).toBe("NOMBRE_REPETIDO");
  });
  it("sin permiso (RLS)", () => {
    expect(codigoDeError({ code: "42501", message: "new row violates row-level security policy" })).toBe("SIN_PERMISO");
    expect(codigoDeError({ code: "P0001", message: "SIN_PERMISO" })).toBe("SIN_PERMISO");
  });
  it("cadena suspendida", () => {
    expect(codigoDeError({ code: "P0001", message: "CADENA_SUSPENDIDA" })).toBe("CADENA_SUSPENDIDA");
  });
  it("sin conexión", () => {
    expect(codigoDeError({ code: "", message: "TypeError: Network request failed" })).toBe("SIN_CONEXION");
    expect(codigoDeError(new TypeError("Failed to fetch"))).toBe("SIN_CONEXION");
  });
  it("ejercicio inexistente y desconocido", () => {
    expect(codigoDeError({ code: "P0001", message: "EJERCICIO_INEXISTENTE" })).toBe("EJERCICIO_INEXISTENTE");
    expect(codigoDeError({ code: "XX000", message: "otra cosa" })).toBe("DESCONOCIDO");
    expect(codigoDeError("raro")).toBe("DESCONOCIDO");
  });
});

describe("Ruta de la foto", () => {
  it("<cadena>/<persona>/<archivo>.jpg", () => {
    expect(rutaDeFoto("g1", "u1", "abc")).toBe("g1/u1/abc.jpg");
    expect(rutaDeFoto("g2", "u9", "x-y")).toBe("g2/u9/x-y.jpg");
  });
});

describe("Reducción de la foto (1280 px de lado mayor)", () => {
  it("achica por el lado mayor", () => {
    expect(redimension(4000, 3000)).toEqual({ width: 1280 });
    expect(redimension(3000, 4000)).toEqual({ height: 1280 });
  });
  it("no agranda una foto chica", () => {
    expect(redimension(800, 600)).toBeNull();
  });
});

describe("Acciones según el ámbito", () => {
  const ej = desdeFila(fila);
  it("editar y borrar solo en los personales propios", () => {
    expect(esAccionPropia(ej, "u1")).toBe(true);
    expect(esAccionPropia(ej, "u2")).toBe(false);
    expect(esAccionPropia({ ...ej, ambito: "gimnasio", usuarioId: null }, "u1")).toBe(false);
    expect(esAccionPropia({ ...ej, ambito: "global", usuarioId: null, gimnasioId: null }, "u1")).toBe(false);
  });
});
