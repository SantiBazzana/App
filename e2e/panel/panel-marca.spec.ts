import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../entorno.mjs";

/**
 * C-37 (tarea 5.1, spec panel-del-gimnasio): el Jefe cambia el color y el logo de su cadena desde
 * Marca; un SVG se rechaza; el admin de sede no ve la sección y recibe 403.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * Cambiar la marca necesita SUPABASE_SERVICE_ROLE_KEY (local) para dejar la de Norte como estaba.
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const servicio = () => createClient(SUPABASE_URL, claveServicio, { auth: { persistSession: false, autoRefreshToken: false } });
// PNG de 1×1 px, transparente.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');

const main = (page: Page) => page.locator("main:visible");

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
}

test.describe("Marca (Jefe de Administradores)", () => {
  let original: { color_acento: string | null; logo_path: string | null } | null = null;

  test.beforeAll(async () => {
    if (!claveServicio) return;
    const r = await servicio().from("gimnasio").select("color_acento, logo_path").eq("id", GIMNASIO_NORTE).single();
    if (r.error) throw r.error;
    original = r.data;
  });

  test.afterAll(async () => {
    if (!claveServicio || !original) return;
    const s = servicio();
    const actual = await s.from("gimnasio").select("logo_path").eq("id", GIMNASIO_NORTE).single();
    const r = await s.from("gimnasio").update(original).eq("id", GIMNASIO_NORTE);
    if (r.error) throw r.error;
    const subido = actual.data?.logo_path;
    if (subido && subido !== original.logo_path) await s.storage.from("marcas").remove([subido]);
  });

  test("cambia el color, sube un PNG y el panel usa la marca nueva", async ({ page }) => {
    test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local) para restaurar la marca de Norte.");
    await ingresar(page, "jefe.norte@ejemplo.test");
    await page.goto(`${NORTE}/marca`);
    await expect(main(page).getByRole("heading", { name: "Marca", level: 1 })).toBeVisible();
    await expect(main(page).getByText("Los nombres los cambia la plataforma", { exact: false })).toBeVisible();

    await main(page).getByLabel("Color de acento").fill("#2e7d32");
    await main(page).locator('input[name="logo"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
    await expect(main(page).getByText("logo.png (sin guardar)")).toBeVisible();
    await main(page).getByRole("button", { name: "Guardar marca" }).click();
    await expect(main(page).getByText("Listo, guardamos la marca.")).toBeVisible();

    await expect
      .poll(async () => (await servicio().from("gimnasio").select("color_acento, logo_path").eq("id", GIMNASIO_NORTE).single()).data)
      .toMatchObject({ color_acento: "#2e7d32", logo_path: expect.stringMatching(new RegExp(`^${GIMNASIO_NORTE}/logo-\\d+\\.png$`)) });
    await page.reload();
    await expect(main(page).getByLabel("Color de acento")).toHaveValue("#2e7d32");
  });

  test("un SVG no se acepta como logo", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test");
    await page.goto(`${NORTE}/marca`);
    await main(page).locator('input[name="logo"]').setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: SVG });
    await expect(main(page).getByText("«logo.svg» no sirve", { exact: false })).toBeVisible();
  });

  test("un color que no es hex no deja guardar", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test");
    await page.goto(`${NORTE}/marca`);
    await main(page).getByLabel("Color de acento").fill("naranja");
    await expect(main(page).getByText("El color tiene que ser un hex de 6 dígitos", { exact: false })).toBeVisible();
    await expect(main(page).getByRole("button", { name: "Guardar marca" })).toBeDisabled();
  });
});

test.describe("Marca (admin de sede)", () => {
  test("no ve Marca en el menú y la URL directa da 403", async ({ page }) => {
    await ingresar(page, "admin.centro1@ejemplo.test");
    await expect(page.getByRole("navigation").getByRole("link", { name: "Marca" })).toHaveCount(0);
    await page.goto(`${NORTE}/marca`);
    await expect(main(page).getByText("No tenés acceso a esta sección")).toBeVisible();
  });
});
