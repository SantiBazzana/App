import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, SUPABASE_URL } from "../entorno.mjs";

/**
 * C-41 (specs desafios-del-gimnasio y panel-del-gimnasio): la admin de Centro publica un desafío,
 * una socia se suma desde la app con un alias, la admin ve el ranking sin nombres, oculta el alias y
 * borra el desafío. La entrenadora no accede.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * Usa solo las cuentas ficticias del seed.
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const SUFIJO = Date.now().toString(36);
const TITULO = `Constancia e2e ${SUFIJO}`;
const ALIAS = `Topo ${SUFIJO}`.slice(0, 20);
const SOCIA = "socio.centro@ejemplo.test";

const main = (page: Page) => page.locator("main:visible");
const dialogo = (page: Page) => page.locator("dialog[open]");

async function cliente(email: string): Promise<SupabaseClient> {
  const c = createClient(SUPABASE_URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
  const ingreso = await c.auth.signInWithPassword({ email, password: CONTRASENA });
  if (ingreso.error) throw ingreso.error;
  return c;
}

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
}

/** Fecha de hoy y dentro de `dias`, en la zona de la cadena. */
const fecha = (dias: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(Date.now() + dias * 86_400_000));

test.describe("Desafíos (admin de sede)", () => {
  test("publica, ve el ranking con alias, oculta uno y borra", async ({ page }) => {
    await ingresar(page, "admin.centro1@ejemplo.test");
    await main(page).page().goto(`${NORTE}/desafios`);
    await main(page).getByRole("link", { name: "Nuevo desafío" }).first().click();

    // Con errores no se guarda y lo escrito queda.
    await main(page).getByLabel("Termina").fill(fecha(44));
    await main(page).getByLabel("Objetivo (días)").fill("12");
    await main(page).getByRole("button", { name: "Publicar desafío" }).click();
    await expect(main(page).getByRole("alert").first()).toContainText("Revisá 2 campos");
    await expect(main(page).getByText("Dura 45 días. El máximo es 31.")).toBeVisible();
    await expect(main(page).getByLabel("Objetivo (días)")).toHaveValue("12");

    await main(page).getByLabel("Título").fill(TITULO);
    await main(page).getByLabel("Termina").fill(fecha(20));
    await main(page).getByRole("button", { name: "Publicar desafío" }).click();
    await expect(main(page).getByRole("heading", { level: 1, name: TITULO })).toBeVisible();
    await expect(main(page).getByText("Todavía no se sumó nadie")).toBeVisible();
    const id = page.url().split("/").pop() as string;

    const socia = await cliente(SOCIA);
    const suma = await socia.rpc("participar_en_desafio", { p_desafio: id, p_alias: ALIAS });
    expect(suma.error).toBeNull();

    await page.reload();
    await expect(main(page).getByRole("cell", { name: ALIAS, exact: true })).toBeVisible();
    // Ningún nombre ni email de la socia en la página.
    await expect(main(page)).not.toContainText(/Santiago|socio\.centro@/);

    await main(page).getByRole("button", { name: `Ocultar el alias ${ALIAS}` }).click();
    await dialogo(page).getByRole("button", { name: "Ocultar alias" }).click();
    await dialogo(page).getByRole("button", { name: "Listo" }).click();
    await expect(main(page).getByRole("cell", { name: "Alias oculto" })).toBeVisible();
    await expect(main(page)).not.toContainText(ALIAS);

    await main(page).getByRole("button", { name: "Borrar" }).click();
    await expect(dialogo(page)).toContainText("1 persona participa");
    await dialogo(page).getByRole("button", { name: "Borrar desafío" }).click();
    await expect(page).toHaveURL(new RegExp(`${NORTE}/desafios$`));
    await expect(main(page).getByRole("link", { name: TITULO })).toHaveCount(0);

    const lista = await socia.rpc("desafios_de_la_app", { p_gimnasio: GIMNASIO_NORTE });
    expect(JSON.stringify(lista.data)).not.toContain(TITULO);
  });

  test("la entrenadora no accede", async ({ page }) => {
    await ingresar(page, "entrenador.centro@ejemplo.test");
    await page.goto(`${NORTE}/desafios`);
    await expect(main(page).getByText("No tenés acceso a esta sección")).toBeVisible();
    await expect(main(page)).not.toContainText("Nuevo desafío");
  });
});
