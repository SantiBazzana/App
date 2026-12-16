import { describe, expect, it } from "vitest";
import { armarMensajePush, fechaLarga, pendientesDeServidor, textoFinDeServicio } from "./index";

describe("aviso de fin de servicio (C-54)", () => {
  it("dice la cadena y hasta cuándo, sin datos de la persona", () => {
    expect(textoFinDeServicio("Cadena Oeste", "2027-01-15")).toEqual({
      titulo: "Cadena Oeste deja de usar la app",
      cuerpo: "Descargá tus datos antes del 15 de enero.",
    });
    expect(fechaLarga("2027-09-01")).toBe("1 de septiembre");
  });

  it("arma la push con lo que devuelve la base", () => {
    const [pendiente] = pendientesDeServidor([
      {
        notificacion_id: "0f6e1b1e-6f0a-4a8e-9f0e-000000000001",
        expo_token: "ExpoPushToken[x]",
        tipo: "fin_de_servicio",
        aviso_titulo: "Cadena Oeste",
        aviso_cuerpo: "2027-01-15",
        autor_nombre: null,
        referencia_id: "b0000000-0000-4000-8000-000000000001",
        analisis_ok: null,
      },
    ]);
    expect(armarMensajePush(pendiente!)).toMatchObject({
      title: "Cadena Oeste deja de usar la app",
      body: "Descargá tus datos antes del 15 de enero.",
      data: { tipo: "fin_de_servicio" },
    });
  });
});
