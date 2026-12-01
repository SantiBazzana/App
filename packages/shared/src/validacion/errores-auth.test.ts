import { describe, expect, it } from "vitest";
import { tipoDeErrorAuth } from "./errores-auth";

describe("tipoDeErrorAuth (C-05, design D6)", () => {
  it.each([
    ["invalid_credentials", "credenciales"],
    ["email_not_confirmed", "sin-verificar"],
    ["otp_expired", "codigo"],
    ["over_request_rate_limit", "limite"],
    ["over_email_send_rate_limit", "limite"],
    ["weak_password", "contrasena-debil"],
  ])("%s → %s", (code, tipo) => {
    expect(tipoDeErrorAuth({ code, status: 400 })).toBe(tipo);
  });

  it("un 429 sin código es límite de intentos", () => {
    expect(tipoDeErrorAuth({ status: 429 })).toBe("limite");
  });

  it("un error de red y uno desconocido", () => {
    expect(tipoDeErrorAuth(new TypeError("Failed to fetch"))).toBe("red");
    expect(tipoDeErrorAuth({ code: "algo_raro" })).toBe("desconocido");
    expect(tipoDeErrorAuth(null)).toBe("desconocido");
  });
});
