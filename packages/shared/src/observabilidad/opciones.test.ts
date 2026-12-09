import { describe, expect, it } from "vitest";
import { opcionesObservabilidad } from "./opciones";

// C-26 (D5, spec observabilidad-de-errores).
describe("opcionesObservabilidad", () => {
  it("sin DSN no hay observabilidad (desarrollo, tests, CI)", () => {
    expect(opcionesObservabilidad({ dsn: undefined, entorno: "production", version: "1.0.0", cadena: "level" })).toBeNull();
    expect(opcionesObservabilidad({ dsn: "  ", entorno: "production", version: "1.0.0", cadena: "level" })).toBeNull();
  });

  it("con DSN identifica entorno, versión y cadena, sin datos personales", () => {
    const o = opcionesObservabilidad({ dsn: "https://clave@o1.ingest.sentry.io/1", entorno: "staging", version: "1.2.0", cadena: "level" });
    expect(o).toMatchObject({
      dsn: "https://clave@o1.ingest.sentry.io/1",
      environment: "staging",
      release: "level@1.2.0",
      sendDefaultPii: false,
      initialScope: { tags: { cadena: "level" } },
    });
    expect(o?.replaysSessionSampleRate ?? 0).toBe(0);
  });

  it("el entorno por defecto es producción si el build no lo dice", () => {
    expect(opcionesObservabilidad({ dsn: "https://c@o1.ingest.sentry.io/1", entorno: undefined, version: "1.0.0", cadena: "x" })?.environment).toBe(
      "production",
    );
  });

  it("filtra los eventos antes de mandarlos", () => {
    const o = opcionesObservabilidad({ dsn: "https://c@o1.ingest.sentry.io/1", entorno: "production", version: "1.0.0", cadena: "x" });
    const evento = o?.beforeSend({ user: { id: "u-1", email: "a@ejemplo.test" }, extra: { kcal: 500 } });
    expect(evento).toEqual({ user: { id: "u-1" } });
    expect(o?.beforeBreadcrumb({ category: "ui.input", message: "Banana" })).toBeNull();
  });
});
