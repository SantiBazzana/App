import {
  borrarMiCuenta,
  confirmacionValida,
  exportarMisDatos,
  mensajeDeErrorTitular,
  metodoDeIngreso,
  reingresar,
  rolDePersonal,
} from "./datos-titular";

const mockInvocar = jest.fn();
const mockAuth = { sesiones: [] as unknown[], setSession: jest.fn() };
jest.mock("@/lib/supabase", () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => mockInvocar(...args) },
    auth: {
      getSession: () => Promise.resolve({ data: { session: mockAuth.sesiones.shift() ?? null } }),
      setSession: (...args: unknown[]) => mockAuth.setSession(...args),
    },
  },
}));

const NORTE = "b0000000-0000-4000-8000-000000000001";
const errorHttp = (cuerpo: unknown) => ({
  name: "FunctionsHttpError",
  context: { json: () => Promise.resolve(cuerpo) },
});

beforeEach(() => {
  mockInvocar.mockReset();
  mockAuth.setSession.mockReset();
});

describe("Servicio de exportar y borrar (C-25, D7)", () => {
  it("exportar llama a la función con la cadena y valida la respuesta", async () => {
    const datos = {
      url: "http://127.0.0.1:54321/storage/v1/object/sign/exportaciones/a.json?token=x",
      venceEn: "2026-12-08T12:15:00.000Z",
      nombreArchivo: "mis-datos-2026-12-08.json",
    };
    mockInvocar.mockResolvedValue({ data: datos, error: null });
    await expect(exportarMisDatos(NORTE)).resolves.toEqual({ ok: true, datos });
    expect(mockInvocar).toHaveBeenCalledWith("exportar-mis-datos", { body: { gimnasioId: NORTE } });
  });

  it("borrar manda la confirmación tal cual la escribió", async () => {
    mockInvocar.mockResolvedValue({ data: { ok: true, usuarioBorrado: true }, error: null });
    await expect(borrarMiCuenta(NORTE, "BORRAR")).resolves.toEqual({
      ok: true,
      datos: { ok: true, usuarioBorrado: true },
    });
    expect(mockInvocar).toHaveBeenCalledWith("borrar-mi-cuenta", {
      body: { gimnasioId: NORTE, confirmacion: "BORRAR" },
    });
  });

  it.each(["REINGRESO_NECESARIO", "ROL_DE_PERSONAL", "DEMASIADOS_PEDIDOS", "SIN_MEMBRESIA"] as const)(
    "interpreta el código %s del servidor",
    async (codigo) => {
      mockInvocar.mockResolvedValue({ data: null, error: errorHttp({ error: { codigo } }) });
      await expect(borrarMiCuenta(NORTE, "BORRAR")).resolves.toEqual({ ok: false, codigo });
    },
  );

  it("sin red responde SIN_CONEXION", async () => {
    mockInvocar.mockResolvedValue({ data: null, error: { name: "FunctionsFetchError" } });
    await expect(exportarMisDatos(NORTE)).resolves.toEqual({ ok: false, codigo: "SIN_CONEXION" });
    mockInvocar.mockRejectedValue(new TypeError("Network request failed"));
    await expect(exportarMisDatos(NORTE)).resolves.toEqual({ ok: false, codigo: "SIN_CONEXION" });
  });

  it("un error desconocido o una respuesta inválida es ERROR_INTERNO", async () => {
    mockInvocar.mockResolvedValue({ data: null, error: errorHttp({ mensaje: "otro formato" }) });
    await expect(exportarMisDatos(NORTE)).resolves.toEqual({ ok: false, codigo: "ERROR_INTERNO" });
    mockInvocar.mockResolvedValue({ data: { url: "no" }, error: null });
    await expect(exportarMisDatos(NORTE)).resolves.toEqual({ ok: false, codigo: "ERROR_INTERNO" });
  });

  it("cada código tiene su mensaje en español", () => {
    for (const codigo of [
      "SIN_SESION",
      "DATOS_INVALIDOS",
      "REINGRESO_NECESARIO",
      "ROL_DE_PERSONAL",
      "SIN_MEMBRESIA",
      "DEMASIADOS_PEDIDOS",
      "ERROR_INTERNO",
      "SIN_CONEXION",
    ] as const) {
      const mensaje = mensajeDeErrorTitular(codigo);
      expect(mensaje).not.toContain("datosTitular.");
      expect(mensaje.length).toBeGreaterThan(10);
    }
  });
});

describe("Reglas de la confirmación (C-25)", () => {
  it("solo BORRAR exacto habilita el borrado", () => {
    expect(confirmacionValida("BORRAR")).toBe(true);
    for (const texto of ["borrar", "BORRAR ", "BORRA", ""]) expect(confirmacionValida(texto)).toBe(false);
  });

  it("cualquier rol distinto de socio es personal", () => {
    expect(rolDePersonal(["socio"])).toBeNull();
    expect(rolDePersonal(["socio", "entrenador"])).toBe("entrenador");
    expect(rolDePersonal(["jefe_admin"])).toBe("jefe_admin");
  });

  it("el reingreso usa el método con el que entró", () => {
    expect(metodoDeIngreso({ app_metadata: { provider: "google" } })).toBe("google");
    expect(metodoDeIngreso({ app_metadata: { provider: "apple" } })).toBe("apple");
    expect(metodoDeIngreso({ app_metadata: { provider: "email" } })).toBe("email");
    expect(metodoDeIngreso(null)).toBe("email");
  });
});

describe("Reingreso antes de borrar (C-25, D6)", () => {
  const sesionDe = (id: string) => ({ user: { id }, access_token: `a-${id}`, refresh_token: `r-${id}` });

  it("con la misma persona sigue", async () => {
    mockAuth.sesiones = [sesionDe("u1"), sesionDe("u1")];
    await expect(reingresar("u1", async () => ({ ok: true }))).resolves.toEqual({ ok: true });
    expect(mockAuth.setSession).not.toHaveBeenCalled();
  });

  it("con otra cuenta vuelve a la sesión anterior y no sigue", async () => {
    mockAuth.sesiones = [sesionDe("u1"), sesionDe("u2")];
    await expect(reingresar("u1", async () => ({ ok: true }))).resolves.toEqual({ ok: false, error: "otra-cuenta" });
    expect(mockAuth.setSession).toHaveBeenCalledWith({ access_token: "a-u1", refresh_token: "r-u1" });
  });

  it("devuelve el error del ingreso", async () => {
    mockAuth.sesiones = [sesionDe("u1")];
    await expect(reingresar("u1", async () => ({ ok: false, error: "credenciales" }))).resolves.toEqual({
      ok: false,
      error: "credenciales",
    });
  });
});
