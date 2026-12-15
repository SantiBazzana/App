import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, MAILPIT_URL, SUPABASE_URL } from "../entorno.mjs";
import { codigoDelMail } from "../pruebas/apoyo";

/**
 * C-33: el profesional invitado de punta a punta. La socia invita con su cuenta (como la app, por el
 * servicio de la web), el profesional abre el enlace del mail, entra con el código de 6 dígitos, acepta,
 * ve el diario, cambia las metas, la socia recibe el aviso y al cortar el acceso el diario deja de abrir.
 * CAPTURAS=<carpeta> guarda las pantallas para compararlas con los mockups.
 */

const NORTE = "b0000000-0000-4000-8000-000000000001";
const PROFESIONAL = "profesional@ejemplo.test";
const CAPTURAS = process.env.CAPTURAS;
const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10);
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };
const socia = createClient(SUPABASE_URL, CLAVE_PUBLICA, sinSesion);

async function rpc<T>(nombre: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await socia.rpc(nombre, args);
  if (error) throw new Error(`${nombre}: ${error.message}`);
  return data as T;
}

interface MisProfesionales {
  invitaciones: { id: string }[];
  accesos: { id: string; estado: string }[];
}

async function limpiarProfesionales(): Promise<void> {
  const lista = await rpc<MisProfesionales>("mis_profesionales", { p_gimnasio: NORTE });
  for (const i of lista.invitaciones) await rpc("cancelar_invitacion_profesional", { p_id: i.id });
  for (const a of lista.accesos.filter((x) => x.estado === "vigente")) await rpc("revocar_acceso_profesional", { p_id: a.id });
}

/** El enlace de la invitación que llegó a Mailpit. */
async function enlaceDelMail(base: string): Promise<string> {
  let enlace = "";
  await expect
    .poll(
      async () => {
        const r = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${PROFESIONAL}"`)}`);
        const id = ((await r.json()) as { messages?: { ID: string }[] }).messages?.[0]?.ID;
        if (!id) return "";
        const m = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${id}`)).json()) as { Text?: string };
        enlace = /https?:\/\/\S*\/profesional\/invitacion\/[\w-]+/.exec(m.Text ?? "")?.[0] ?? "";
        return enlace;
      },
      { message: "mail de invitación", timeout: 20_000 },
    )
    .not.toBe("");
  return new URL(new URL(enlace).pathname, base).toString();
}

async function capturar(page: Page, nombre: string): Promise<void> {
  if (!CAPTURAS) return;
  await page.screenshot({ path: `${CAPTURAS}/${nombre}-1440.png`, fullPage: true });
  const alto = page.viewportSize()?.height ?? 900;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${CAPTURAS}/${nombre}-390.png`, fullPage: true });
  expect(await page.evaluate("document.documentElement.scrollWidth")).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1440, height: alto });
}

test.beforeAll(async () => {
  const sesion = await socia.auth.signInWithPassword({ email: "socio.centro@ejemplo.test", password: "Desarrollo123!" });
  if (sesion.error) throw sesion.error;
  for (const p_tipo of ["compartir_profesional", "registro_nutricional"]) {
    await rpc("otorgar_consentimiento", { p_gimnasio: NORTE, p_tipo, p_version: "2026-12-provisorio-2" });
  }
  await limpiarProfesionales();
  await fetch(`${MAILPIT_URL}/api/v1/messages`, { method: "DELETE" });
});

test.afterAll(async () => {
  await limpiarProfesionales();
  await rpc("retirar_consentimiento", { p_gimnasio: NORTE, p_tipo: "compartir_profesional" });
});

test("el profesional entra con código, acepta, cambia metas y se corta al revocar", async ({ page, baseURL }) => {
  const jwt = (await socia.auth.getSession()).data.session!.access_token;
  const respuesta = await fetch(`${baseURL}/api/profesional/invitar`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${jwt}` },
    body: JSON.stringify({
      accion: "invitar",
      gimnasioId: NORTE,
      email: PROFESIONAL,
      secciones: ["comidas", "peso", "entrenamientos"],
      historialDesde: hace(30),
      puedeEditarMetas: true,
      dias: 90,
    }),
  });
  expect(respuesta.ok).toBe(true);
  expect(((await respuesta.json()) as { enviada: boolean }).enviada).toBe(true);

  const enlace = await enlaceDelMail(baseURL!);
  await fetch(`${MAILPIT_URL}/api/v1/messages`, { method: "DELETE" });

  // Sin sesión, el enlace manda a ingresar con el email y el código.
  await page.goto(enlace);
  await expect(page).toHaveURL(/\/profesional\/ingreso/);
  await expect(page.getByRole("heading", { name: "Entrá con tu email" })).toBeVisible();
  await capturar(page, "ingreso");
  await page.getByLabel("Email").fill(PROFESIONAL);
  await page.getByRole("button", { name: "Enviarme el código" }).click();
  await page.getByLabel("Código").fill(await codigoDelMail(PROFESIONAL));
  await page.getByRole("button", { name: "Ingresar" }).click();

  // Vuelve a la invitación: dice qué se comparte y recién al aceptar se crea el acceso.
  await expect(page.getByRole("heading", { name: /quiere compartirte su registro/ })).toBeVisible();
  await expect(page.getByText("Podés:")).toBeVisible();
  await capturar(page, "invitacion");
  await page.getByRole("button", { name: "Aceptar" }).click();

  // Con un solo socio, aceptar abre directo su diario.
  await expect(page.getByRole("heading", { name: /^Diario de / })).toBeVisible();
  await expect(page.getByText("@ejemplo.test").first()).toHaveCount(0);
  await capturar(page, "diario");

  // La lista de socios muestra el acceso vigente.
  await page.getByRole("link", { name: "‹ Tus socios" }).click();
  await expect(page.getByRole("heading", { name: "Tus socios" })).toBeVisible();
  await expect(page.getByText("Con acceso")).toBeVisible();
  await capturar(page, "socios");
  await page.getByRole("link", { name: "Abrir diario" }).first().click();

  // Con permiso, edita las metas: queda con origen profesional.
  await page.getByRole("link", { name: "Metas", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Metas de / })).toBeVisible();
  await page.getByLabel("Calorías").first().fill("2250");
  await page.getByLabel("Proteínas g").first().fill("140");
  await page.getByLabel("Carbohidratos g").first().fill("250");
  await page.getByLabel("Grasas g").first().fill("70");
  await page.getByLabel("Agua ml").first().fill("2500");
  await capturar(page, "metas");
  await page.getByRole("button", { name: "Guardar metas" }).click();
  await expect(page.getByText("Listo: guardamos las metas y le avisamos.")).toBeVisible();

  // La socia recibe el aviso, sin los valores.
  const bandeja = await rpc<{ tipo: string; cuerpo: string | null; texto: string | null }[]>("mis_notificaciones", { p_gimnasio: NORTE });
  const aviso = bandeja.find((n) => n.tipo === "meta_profesional");
  expect(aviso?.cuerpo).toBe("metas");
  expect(JSON.stringify(aviso)).not.toContain("2250");

  // Al cortar el acceso, el diario deja de abrir en el siguiente pedido.
  await limpiarProfesionales();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Tu acceso terminó" })).toBeVisible();
  await expect(page.getByText("2250")).toHaveCount(0);
  await capturar(page, "acceso-termino");
});
