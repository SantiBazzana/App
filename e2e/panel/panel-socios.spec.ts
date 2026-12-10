import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { MAILPIT_URL, SUPABASE_URL } from "../entorno.mjs";

/**
 * C-36 (tarea 6.1, specs panel-socios y panel-equipo): Socios, Equipo y Sedes del panel del gimnasio
 * de punta a punta, con las cuentas ficticias del seed y el Mailpit local.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * La baja y la persona sin contraseña necesitan SUPABASE_SERVICE_ROLE_KEY (local).
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const SEDE_CENTRO = "c0000000-0000-4000-8000-000000000001";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const corrida = Date.now().toString(36);
const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const servicio = () => createClient(SUPABASE_URL, claveServicio, { auth: { persistSession: false, autoRefreshToken: false } });

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
}

async function asuntos(email: string): Promise<string[]> {
  const r = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const cuerpo = (await r.json()) as { messages?: { Subject: string }[] };
  return (cuerpo.messages ?? []).map((m) => m.Subject);
}

// Con cacheComponents, Next deja montadas (ocultas) las rutas anteriores: solo lo visible.
const main = (page: Page) => page.locator("main:visible");
const dialogo = (page: Page) => page.locator("dialog[open]");

test.describe("Socios (admin de sede)", () => {
  test("invita por email: sale el mail con la marca y figura en Invitaciones", async ({ page }) => {
    const email = `camila.${corrida}@ejemplo.test`;
    await ingresar(page, "admin.centro1@ejemplo.test");
    await page.goto(`${NORTE}/socios`);
    await expect(main(page).getByText("Los socios de tus sedes: Centro.")).toBeVisible();
    await main(page).getByRole("button", { name: "Invitar socio" }).first().click();
    await dialogo(page).getByLabel("Nombre").fill("Camila Prueba");
    await dialogo(page).getByLabel("Email").fill(email);
    await dialogo(page).getByRole("button", { name: "Mandar invitación" }).click();
    await expect(dialogo(page).getByText(`Le mandamos la invitación a ${email}.`)).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Listo" }).click();
    await expect.poll(() => asuntos(email)).toContain("Cadena Norte te invita a Cadena Norte (ficticia)");

    await page.goto(`${NORTE}/socios?vista=invitaciones`);
    const fila = main(page).getByRole("row", { name: new RegExp(email) });
    await expect(fila.getByText("Pendiente")).toBeVisible();
    page.once("dialog", (d) => void d.accept());
    await fila.getByRole("button", { name: "Revocar" }).click();
    await expect(main(page).getByRole("row", { name: new RegExp(email) })).toHaveCount(0);
  });

  test("da de baja a un socio sin borrar sus datos", async ({ page }) => {
    test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local) para crear al socio.");
    const email = `baja.e2e.${corrida}@ejemplo.test`;
    const s = servicio();
    const u = await s.auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true, user_metadata: { nombre: "Lucía", apellido: `E2E ${corrida}` } });
    if (u.error || !u.data.user) throw u.error ?? new Error("sin usuario");
    const m = await s.from("membresia").insert({ usuario_id: u.data.user.id, gimnasio_id: GIMNASIO_NORTE, rol: "socio" }).select("id").single();
    if (m.error) throw m.error;
    const ms = await s.from("membresia_sede").insert({ membresia_id: m.data.id, sede_id: SEDE_CENTRO, origen: "elegida" });
    if (ms.error) throw ms.error;

    await ingresar(page, "admin.centro1@ejemplo.test");
    await page.goto(`${NORTE}/socios?q=${encodeURIComponent(email)}`);
    const fila = main(page).getByRole("row", { name: new RegExp(email) });
    await fila.getByRole("button", { name: "Dar de baja" }).click();
    await expect(dialogo(page).getByText("No se borra nada")).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Dar de baja" }).click();
    await expect(dialogo(page).getByText("Listo, quedó de baja.")).toBeVisible();

    await page.goto(`${NORTE}/socios?estado=baja&q=${encodeURIComponent(email)}`);
    await expect(main(page).getByRole("row", { name: new RegExp(email) }).getByText("De baja")).toBeVisible();
  });
});

test.describe("Socios (jefe)", () => {
  test("sube un CSV, ve el lote, y abre y cierra el código de mostrador de Centro", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test");
    await page.goto(`${NORTE}/socios/alta`);
    const csv = `nombre,email,sede\nPedro E2E,pedro.${corrida}@ejemplo.test,Centro\nRita E2E,rita.${corrida}@ejemplo.test,Norte\n`;
    await main(page).getByLabel("Archivo CSV").setInputFiles({ name: `socios-${corrida}.csv`, mimeType: "text/csv", buffer: Buffer.from(csv) });
    await main(page).getByRole("button", { name: /Invitar a 2 personas/ }).click();
    await expect(page).toHaveURL(new RegExp(`${NORTE}/socios/lotes/`));
    await expect(main(page).getByRole("heading", { name: `socios-${corrida}.csv` })).toBeVisible();
    await expect(main(page).getByText(`pedro.${corrida}@ejemplo.test`)).toBeVisible();

    await page.goto(`${NORTE}/socios?vista=mostrador`);
    await main(page).getByRole("button", { name: "Centro" }).click();
    await expect(main(page).getByText("Código de mostrador · Centro")).toBeVisible();
    await expect(main(page).locator(".codigo-grande")).toHaveText(/^[A-Z0-9]{4} [A-Z0-9]{4}$/);
    await main(page).getByRole("button", { name: "Cerrar código" }).click();
    await expect(main(page).getByText("El código quedó cerrado.")).toBeVisible();
  });

  test("suma a una entrenadora nueva: sale el mail y figura sin contraseña", async ({ page }) => {
    test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local) para crear la cuenta.");
    const email = `laura.${corrida}@ejemplo.test`;
    await ingresar(page, "jefe.norte@ejemplo.test");
    await page.goto(`${NORTE}/equipo`);
    await main(page).getByRole("button", { name: "Sumar al equipo" }).click();
    await dialogo(page).getByLabel("Nombre").fill("Laura E2E");
    await dialogo(page).getByLabel("Email").fill(email);
    await dialogo(page).getByLabel("Rol").selectOption("entrenador");
    await dialogo(page).getByLabel("Sede").selectOption({ label: "Centro" });
    await dialogo(page).getByRole("button", { name: "Sumar y avisarle" }).click();
    await expect(dialogo(page).getByText(`Listo. Le mandamos un mail a ${email}.`)).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Listo" }).click();
    await expect.poll(() => asuntos(email)).toContain("Te sumaron al equipo de Cadena Norte");
    await expect(main(page).getByRole("row", { name: new RegExp(email) }).getByText("Falta crear la contraseña")).toBeVisible();
  });
});

test("Entrenadora: Socios en solo lectura, sin emails ni acciones", async ({ page }) => {
  await ingresar(page, "entrenador.centro@ejemplo.test");
  await page.goto(`${NORTE}/socios`);
  await expect(main(page).getByText("Solo ves a quien te compartió su progreso")).toBeVisible();
  await expect(main(page).getByRole("button", { name: "Invitar socio" })).toHaveCount(0);
  await expect(main(page).getByRole("button", { name: "Dar de baja" })).toHaveCount(0);
  await expect(main(page).getByText("@ejemplo.test")).toHaveCount(0);
  // Equipo no es para el entrenador: la página muestra el aviso de acceso (forbidden()).
  await page.goto(`${NORTE}/equipo`);
  await expect(page.getByRole("heading", { name: "No tenés acceso a esta sección" })).toBeVisible();
  await expect(page.getByText("jefe.norte@ejemplo.test")).toHaveCount(0);
});
