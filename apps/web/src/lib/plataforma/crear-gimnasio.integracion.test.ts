import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { crearGimnasio, ErrorDeAlta } from "../../../../../tools/crear-gimnasio";

/**
 * C-08 (tarea 4.1): el script `pnpm tools:crear-gimnasio` contra la Supabase local real (design D11).
 * Ingresa con las credenciales del entorno y pasa por el mismo control que el panel: un Jefe recibe SIN_PERMISO.
 * Usuarios ficticios del seed; la service role local sale de `supabase status -o env` (nunca del código).
 */

const URL_BASE = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const CONTRASENA_SEED = "Desarrollo123!";
const corrida = Date.now().toString(36);
const RAIZ = fileURLToPath(new URL("../../../../../", import.meta.url));

const entorno = (email: string) => ({
  NEXT_PUBLIC_SUPABASE_URL: URL_BASE,
  MAILPIT_URL: MAILPIT,
  NEXT_PUBLIC_SITIO_URL: "http://sitio.ejemplo.test",
  SUPERADMIN_EMAIL: email,
  SUPERADMIN_CLAVE: CONTRASENA_SEED,
  SUPABASE_SERVICE_ROLE_KEY: CLAVE_SERVICIO,
});

const codigoDe = async (p: Promise<unknown>) =>
  p.then(
    () => "OK",
    (e: unknown) => (e instanceof ErrorDeAlta ? e.codigo : String(e)),
  );

describe("Script tools:crear-gimnasio", () => {
  it("con credenciales de Jefe responde SIN_PERMISO y no crea nada", async () => {
    const args = ["--nombre", "No va", "--slug", `no-va-${corrida}`, "--plan", "Demo"];
    expect(await codigoDe(crearGimnasio(args, entorno("jefe.norte@ejemplo.test")))).toBe("SIN_PERMISO");
  });

  it("como superadmin crea la cadena, las sedes, el Jefe y la invitación de socios", async () => {
    const r = await crearGimnasio(
      [
        ...["--nombre", `Cadena CLI ${corrida}`, "--slug", `cli-${corrida}`, "--plan", "demo"],
        ...["--sede", "Centro", "--sede", "Norte"],
        ...["--jefe-email", `jefe.cli.${corrida}@ejemplo.test`, "--jefe-nombre", "Teo", "--jefe-apellido", "Prueba"],
        ...["--invitacion-socios", "50"],
      ],
      entorno("superadmin@ejemplo.test"),
    );
    expect(r.sedes.map((s) => s.nombre)).toEqual(["Centro", "Norte"]);
    expect(r.jefe).toEqual({ email: `jefe.cli.${corrida}@ejemplo.test`, cuentaNueva: true, mailEnviado: true });
    expect(r.invitacion?.url).toBe(`http://sitio.ejemplo.test/invitacion/${r.invitacion?.codigo}`);
  });

  it("corre con el Node del repo (cargador incluido) y sale con error para un Jefe", async () => {
    const ejecutar = promisify(execFile);
    const salida = await ejecutar(
      process.execPath,
      ["--no-warnings", "--import", "./tools/cargador.ts", "tools/crear-gimnasio.ts", "--nombre", "X", "--slug", `x-${corrida}`, "--plan", "Demo"],
      { cwd: RAIZ, env: { ...process.env, ...entorno("jefe.norte@ejemplo.test") } },
    ).then(
      () => ({ codigo: 0, stderr: "" }),
      (e: { code?: number; stderr?: string }) => ({ codigo: e.code ?? -1, stderr: e.stderr ?? "" }),
    );
    expect(salida.codigo).toBe(1);
    expect(salida.stderr).toContain("CODIGO=SIN_PERMISO");
  });
});
