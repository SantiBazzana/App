import { describe, expect, it } from "vitest";
import { diaCorto, diaLargo, duracion, haceCuanto, kg, metros, numero, numeroDeEje } from "./formato-seguimiento";

const ZONA = "America/Argentina/Buenos_Aires";
// Viernes 11/12/2026 12:00 en Buenos Aires (UTC-3).
const AHORA = new Date("2026-12-11T15:00:00Z");

describe("formato del seguimiento", () => {
  it("números y kilos en es-AR", () => {
    expect(numero(6840)).toBe("6.840");
    expect(numero(118.666)).toBe("118,7");
    expect(kg(6840)).toBe("6.840 kg");
    expect(kg(2.5)).toBe("2,5 kg");
    expect(metros(800)).toBe("800 m");
    expect(metros(5200)).toBe("5,2 km");
    expect(numeroDeEje(16000)).toBe("16k");
    expect(numeroDeEje(3)).toBe("3");
  });

  it("duraciones", () => {
    expect(duracion(4320)).toBe("1 h 12 min");
    expect(duracion(3600)).toBe("1 h");
    expect(duracion(3480)).toBe("58 min");
    expect(duracion(70)).toBe("1 min 10 s");
    expect(duracion(55)).toBe("55 s");
  });

  it("fechas en la zona de la cadena", () => {
    expect(diaCorto("2026-12-10T21:05:00Z", ZONA)).toBe("Jue 10/12");
    // 02:00 UTC del 11 todavía es el 10 en Buenos Aires.
    expect(diaCorto("2026-12-11T02:00:00Z", ZONA)).toBe("Jue 10/12");
    expect(diaLargo("2026-12-10T21:05:00Z", ZONA)).toBe("Jueves 10/12 · 18:05");
  });

  it("hace cuánto, por día local", () => {
    expect(haceCuanto("2026-12-11T13:00:00Z", AHORA, ZONA)).toBe("Hoy");
    expect(haceCuanto("2026-12-11T02:00:00Z", AHORA, ZONA)).toBe("Ayer");
    expect(haceCuanto("2026-12-08T15:00:00Z", AHORA, ZONA)).toBe("Hace 3 días");
    expect(haceCuanto("2026-11-20T15:00:00Z", AHORA, ZONA)).toBe("Vie 20/11");
  });
});
