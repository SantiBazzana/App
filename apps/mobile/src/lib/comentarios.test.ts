import AsyncStorage from "@react-native-async-storage/async-storage";
import type { MiComentario } from "@app/shared";
import {
  cuandoComento,
  extracto,
  guardarEnTelefono,
  leerDelTelefono,
  nombreDeAutor,
  separarNuevos,
  textoDelEntrenamiento,
} from "./comentarios";

// Sin el cliente real: su refresco automático de sesión queda corriendo al cerrar Jest.
jest.mock("./supabase", () => ({ supabase: { rpc: jest.fn() } }));

const ZONA = "America/Argentina/Buenos_Aires";
// Viernes 11/12/2026, 12:00 en Buenos Aires.
const AHORA = new Date("2026-12-11T15:00:00Z");

const comentario = (id: string, leido: boolean): MiComentario => ({
  id,
  texto: "Bien",
  creadoEn: "2026-12-11T12:02:00Z",
  editado: false,
  leido,
  entrenamientoId: "e1",
  entrenamientoTitulo: "Piernas pesado",
  entrenamientoInicio: "2026-12-10T21:05:00Z",
  autorNombre: "Elena",
  autorApellido: "Esposito",
});

describe("formato de los comentarios", () => {
  it("el autor con la inicial del apellido, sin email", () => {
    expect(nombreDeAutor("Elena", "Esposito")).toBe("Elena E.");
    expect(nombreDeAutor("Diego", null)).toBe("Diego");
    expect(nombreDeAutor(null, null)).toBe("Tu entrenador");
  });

  it("cuándo comentó, en la zona del teléfono", () => {
    expect(cuandoComento("2026-12-11T12:02:00Z", AHORA, ZONA)).toBe("Hoy, 9:02");
    expect(cuandoComento("2026-12-10T23:14:00Z", AHORA, ZONA)).toBe("Ayer, 20:14");
    expect(cuandoComento("2026-12-08T15:00:00Z", AHORA, ZONA)).toBe("Martes 8/12");
  });

  it("el entrenamiento comentado", () => {
    expect(textoDelEntrenamiento("Piernas pesado", "2026-12-10T21:05:00Z", ZONA)).toBe("Piernas pesado · jueves 10/12");
  });

  it("el extracto corta en una palabra y agrega puntos suspensivos", () => {
    expect(extracto("  Corto  ")).toBe("Corto");
    const largo = "Coincido con Diego. Antes de la sentadilla sumá 2 series de movilidad de cadera y contame cómo sigue";
    const e = extracto(largo, 60);
    expect(e.length).toBeLessThanOrEqual(61);
    expect(e.endsWith("…")).toBe(true);
    expect(e).toBe("Coincido con Diego. Antes de la sentadilla sumá 2 series de…");
  });

  it("separa los nuevos de los anteriores, manteniendo el orden", () => {
    const { nuevos, anteriores } = separarNuevos([comentario("a", false), comentario("b", true), comentario("c", false)]);
    expect(nuevos.map((c) => c.id)).toEqual(["a", "c"]);
    expect(anteriores.map((c) => c.id)).toEqual(["b"]);
  });
});

describe("copia en el teléfono para mirar sin conexión", () => {
  beforeEach(() => AsyncStorage.clear());

  it("guarda y lee la última lista por persona y cadena", async () => {
    await guardarEnTelefono("yo", "norte", [comentario("a", false)]);
    expect((await leerDelTelefono("yo", "norte")).map((c) => c.id)).toEqual(["a"]);
    expect(await leerDelTelefono("otra", "norte")).toEqual([]);
    expect(await leerDelTelefono("yo", "sur")).toEqual([]);
  });

  it("una copia rota se ignora", async () => {
    await AsyncStorage.setItem("comentarios:yo:norte", "{no es json");
    expect(await leerDelTelefono("yo", "norte")).toEqual([]);
  });
});
