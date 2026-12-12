import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../entorno.mjs";

/**
 * C-42 (specs metricas-del-gimnasio, socios-en-riesgo y panel-del-gimnasio): el Jefe ve los números
 * de la cadena, abre la lista de riesgo y cambia el umbral; la admin de Centro ve solo lo suyo; la
 * entrenadora no accede.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * El seed no tiene a nadie en riesgo (todos se sumaron hoy): con la clave de servicio local se corre
 * hacia atrás el alta de dos socios ficticios y al final se vuelve como estaba.
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
/** De la sede Norte y de la sede Centro. */
const DE_NORTE = "socio.norte@ejemplo.test";
const DE_CENTRO = "socio.menor@ejemplo.test";
const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

const main = (page: Page) => page.locator("main:visible");
const dialogo = (page: Page) => page.locator("dialog[open]");

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
}

test.describe("Métricas y socios en riesgo", () => {
  test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local) para preparar socios en riesgo.");
  const servicio = () => createClient(SUPABASE_URL, claveServicio, { auth: { persistSession: false, autoRefreshToken: false } });
  const originales: { id: string; alta_en: string }[] = [];

  test.beforeAll(async () => {
    const admin = servicio();
    const usuarios = await admin.auth.admin.listUsers({ perPage: 200 });
    if (usuarios.error) throw usuarios.error;
    for (const email of [DE_NORTE, DE_CENTRO]) {
      const usuario = usuarios.data.users.find((u) => u.email === email);
      const m = await admin.from("membresia").select("id, alta_en").eq("usuario_id", usuario?.id ?? "").eq("gimnasio_id", GIMNASIO_NORTE).single();
      if (m.error) throw m.error;
      originales.push({ id: m.data.id, alta_en: m.data.alta_en });
      const hace40 = new Date(Date.now() - 40 * 86_400_000).toISOString();
      const cambio = await admin.from("membresia").update({ alta_en: hace40 }).eq("id", m.data.id);
      if (cambio.error) throw cambio.error;
    }
  });

  test.afterAll(async () => {
    const admin = servicio();
    for (const o of originales) await admin.from("membresia").update({ alta_en: o.alta_en }).eq("id", o.id);
    await admin.from("gimnasio").update({ dias_riesgo: 10 }).eq("id", GIMNASIO_NORTE);
  });

  test("el Jefe ve los números, abre la lista, filtra y cambia el umbral", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test");
    await page.goto(`${NORTE}/metricas`);
    await expect(main(page).getByRole("heading", { level: 1, name: "Métricas" })).toBeVisible();
    await expect(main(page).getByText("Uso de la app en toda la cadena, sin datos de personas.")).toBeVisible();
    await expect(main(page).getByRole("img", { name: "Socios activos por semana" })).toBeVisible();
    await expect(main(page).getByText("Retención desde el alta")).toBeVisible();
    await expect(main(page)).not.toContainText("@ejemplo.test");

    await main(page).getByRole("link", { name: /^Socios en riesgo \(/ }).click();
    await expect(main(page).getByRole("cell", { name: new RegExp(DE_NORTE) })).toBeVisible();
    await expect(main(page).getByRole("cell", { name: new RegExp(DE_CENTRO) })).toBeVisible();
    await expect(main(page).getByText("Sin entrenamientos en la app").first()).toBeVisible();

    await main(page).getByLabel("Tiempo sin entrenar").selectOption("mas_de_60");
    await expect(main(page).getByText("Nadie con esos filtros")).toBeVisible();
    await main(page).getByRole("link", { name: "Quitar filtros" }).click();
    await expect(main(page).getByRole("cell", { name: new RegExp(DE_NORTE) })).toBeVisible();

    await main(page).getByRole("button", { name: "Cambiar" }).click();
    await dialogo(page).getByLabel("Días sin entrenar").fill("3");
    await dialogo(page).getByRole("button", { name: "Guardar" }).click();
    await expect(dialogo(page).getByRole("alert")).toHaveText("Poné un número de 5 a 60.");
    await dialogo(page).getByLabel("Días sin entrenar").fill("60");
    await dialogo(page).getByRole("button", { name: "Guardar" }).click();
    await expect(dialogo(page)).toContainText("ahora el riesgo empieza a los 60 días");
    await dialogo(page).getByRole("button", { name: "Listo" }).click();
    await expect(main(page).getByText("No hay socios en riesgo")).toBeVisible();
  });

  test("la admin de Centro ve solo su sede y no cambia el umbral", async ({ page }) => {
    const cambio = await servicio().from("gimnasio").update({ dias_riesgo: 10 }).eq("id", GIMNASIO_NORTE);
    expect(cambio.error).toBeNull();
    await ingresar(page, "admin.centro1@ejemplo.test");
    await page.goto(`${NORTE}/metricas`);
    // Centro tiene menos de 5 socios activos: no hay números de uso.
    await expect(main(page).getByText("Todavía hay pocos socios para mostrar métricas")).toBeVisible();

    await page.goto(`${NORTE}/metricas/riesgo`);
    await expect(main(page).getByRole("cell", { name: new RegExp(DE_CENTRO) })).toBeVisible();
    await expect(main(page)).not.toContainText(DE_NORTE);
    await expect(main(page).getByRole("button", { name: "Cambiar" })).toHaveCount(0);
  });

  test("la entrenadora no accede", async ({ page }) => {
    await ingresar(page, "entrenador.centro@ejemplo.test");
    await page.goto(`${NORTE}/metricas`);
    await expect(main(page).getByText("No tenés acceso a esta sección")).toBeVisible();
    await page.goto(`${NORTE}/metricas/riesgo`);
    await expect(main(page).getByText("No tenés acceso a esta sección")).toBeVisible();
  });
});
