import { accesoDesdeServidor } from "@/lib/foto-plato";

// mi_cuota_ia (C-27) devuelve una fila y pone restantes en 0 mientras falta el consentimiento.
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const fila = (usados: number, habilitada: boolean) => [{ habilitada, tope: 3, usados, restantes: habilitada ? 3 - usados : 0 }];

describe("acceso a la foto del plato", () => {
  it("antes del consentimiento los análisis que quedan salen del tope y los usados", () => {
    expect(accesoDesdeServidor(true, fila(0, false))).toEqual({ habilitada: true, restantes: 3, tope: 3 });
  });
  it("con usos descuenta, sin bajar de cero", () => {
    expect(accesoDesdeServidor(true, fila(1, true)).restantes).toBe(2);
    expect(accesoDesdeServidor(true, fila(4, false)).restantes).toBe(0);
  });
  it("la cadena con la IA apagada no la ofrece", () => {
    expect(accesoDesdeServidor(false, fila(0, false)).habilitada).toBe(false);
  });
});
