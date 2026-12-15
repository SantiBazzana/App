import { expect, test, type Page } from "@playwright/test";

/**
 * C-45 (specs plataforma-superadmin y catalogo-global): código de barras en el alimento global y la
 * página «Códigos de barras», con las cuentas ficticias del seed (`supabase/seed.sql`).
 */

const CONTRASENA = "Desarrollo123!";
const corrida = Date.now().toString(36);

/** EAN-13 válido y distinto en cada corrida (prefijo 779 + 9 dígitos + verificador). */
function codigoDeLaCorrida(): string {
  const cuerpo = `779${String(Date.now()).slice(-9)}`;
  const suma = [...cuerpo].reduce((n, d, i) => n + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return `${cuerpo}${(10 - (suma % 10)) % 10}`;
}

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test.describe("Requirement: Códigos de barras en la plataforma", () => {
  test("un Jefe de cadena recibe 403 en la página de códigos de barras", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test");
    const respuesta = await page.goto("/plataforma/codigos-de-barras");
    expect(respuesta?.status()).toBe(403);
  });

  test("la superadministradora ve las métricas y los códigos pendientes sin datos de socios", async ({ page }) => {
    await ingresar(page, "superadmin@ejemplo.test");
    await page.goto("/plataforma/codigos-de-barras");
    await expect(page.getByRole("heading", { name: "Códigos de barras" })).toBeVisible();
    await expect(page.getByText("Últimos 30 días · sin datos de socios ni cadenas")).toBeVisible();
    await expect(page.getByText("Cargados por socios y no están en la base")).toBeVisible();
    await expect(page.getByText("Solo códigos que cargaron 3 socios o más.", { exact: false })).toBeVisible();
  });

  test("«Crear global» llega al formulario precargado con el código y la cantidad de socios", async ({ page }) => {
    const codigo = codigoDeLaCorrida();
    await ingresar(page, "superadmin@ejemplo.test");
    await page.goto(
      `/plataforma/alimentos/nuevo?codigo=${codigo}&nombre=${encodeURIComponent(`Alfajor E2E ${corrida}`)}&marca=Ejemplo&kcal=430&proteinas=5.2&carbohidratos=62&grasas=18&socios=9`,
    );
    await expect(page.getByText("Precargado con la mediana de 9 socios.", { exact: false })).toBeVisible();
    await expect(page.getByLabel("Código de barras (opcional)")).toHaveValue(codigo);
    await expect(page.getByLabel("Nombre", { exact: true })).toHaveValue(`Alfajor E2E ${corrida}`);
    await expect(page.getByLabel("kcal", { exact: true })).toHaveValue("430");
  });

  test("un código mal escrito no se guarda; uno válido queda visible en el listado", async ({ page }) => {
    const codigo = codigoDeLaCorrida();
    const nombre = `Galletitas E2E ${corrida}`;
    await ingresar(page, "superadmin@ejemplo.test");
    await page.goto("/plataforma/alimentos/nuevo");
    await page.getByLabel("Nombre", { exact: true }).fill(nombre);
    await page.getByLabel("kcal", { exact: true }).fill("410");
    await page.getByLabel("Proteínas (g)").fill("9.8");
    await page.getByLabel("Carbohidratos (g)").fill("71");
    await page.getByLabel("Grasas (g)").fill("9.5");

    await page.getByLabel("Código de barras (opcional)").fill(`${codigo.slice(0, 12)}${(Number(codigo.at(-1)) + 1) % 10}`);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Revisá los datos del formulario.")).toBeVisible();

    await page.getByLabel("Código de barras (opcional)").fill(codigo);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page).toHaveURL(/\/plataforma\/alimentos$/);

    await page.goto(`/plataforma/alimentos?q=${encodeURIComponent(nombre)}`);
    await expect(page.locator("tr", { hasText: nombre })).toContainText(codigo);
  });
});
