import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

/**
 * C-54 (spec baja-de-cadena): baja con plazo, datos para el gimnasio y borrado definitivo, de punta a
 * punta. El plazo de 30 días se adelanta en la base local, que es lo único que no se puede esperar.
 *
 * E2E_CONTENEDOR_DB apunta a otra pila local; con E2E_CAPTURAS=<carpeta> guarda capturas.
 */

const CONTRASENA = "Desarrollo123!";
const CONTENEDOR = process.env.E2E_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const corrida = Date.now().toString(36);
const slug = `e2e-baja-${corrida}`;
const nombre = `Cadena Baja ${corrida}`;

const sql = (consulta: string): void => {
  execFileSync("docker", ["exec", CONTENEDOR, "psql", "-U", "postgres", "-v", "ON_ERROR_STOP=1", "-c", consulta]);
};

async function captura(page: Page, archivo: string): Promise<void> {
  const carpeta = process.env.E2E_CAPTURAS;
  if (!carpeta) return;
  for (const [sufijo, width, height] of [["movil", 390, 844], ["escritorio", 1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await expect(page.getByText("Cargando…")).toHaveCount(0);
    await page.screenshot({ path: `${carpeta}/${archivo}-${sufijo}.png`, fullPage: true });
  }
}

test("Requirement: baja, datos para el gimnasio y borrado definitivo de una cadena", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("superadmin@ejemplo.test");
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).not.toHaveURL(/\/login/);

  await page.goto("/plataforma/cadenas/nueva");
  await page.getByLabel("Nombre de la cadena").fill(nombre);
  await page.getByLabel("Identificador").fill(slug);
  await page.getByRole("button", { name: "Crear cadena" }).click();
  await expect(page).toHaveURL(/\/plataforma\/cadenas\/[0-9a-f-]{36}$/);
  const detalle = page.url();

  await page.getByRole("button", { name: "Dar de baja…" }).click();
  await page.getByLabel(/Para confirmar, escribí el identificador/).fill(slug);
  await captura(page, "02-baja");
  await page.getByRole("button", { name: "Dar de baja la cadena" }).click();

  await expect(page.getByText("Los socios ya recibieron el aviso")).toBeVisible();
  await expect(page.getByText("30 días", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Borrar definitivamente…" })).toBeDisabled();
  await captura(page, "03-en-baja");

  await page.getByRole("button", { name: "Descargar datos del gimnasio" }).click();
  const enlace = page.getByRole("link", { name: new RegExp(`Descargar ${slug}-.*\\.zip`) });
  await expect(enlace).toBeVisible();
  const zip = await page.request.get((await enlace.getAttribute("href")) as string);
  expect(zip.ok()).toBe(true);
  expect((await zip.body()).subarray(0, 2).toString()).toBe("PK");
  await captura(page, "04-exportar");

  sql(`update public.gimnasio set baja_en = now() - interval '31 days' where slug = '${slug}'`);
  await page.reload();
  await expect(page.getByText("Vencido", { exact: true })).toBeVisible();
  await captura(page, "05-vencido");

  await page.getByRole("button", { name: "Borrar definitivamente…" }).click();
  const confirmar = page.getByRole("button", { name: "Borrar definitivamente", exact: true });
  await expect(confirmar).toBeDisabled();
  await page.getByLabel(/Para confirmar, escribí el identificador/).fill(slug);
  await captura(page, "06-borrar");
  // Se corta la conexión después de iniciar: el avance frena y «Continuar» retoma donde quedó.
  let envios = 0;
  await page.route("**/plataforma/cadenas/**", (ruta) => {
    if (ruta.request().method() === "POST" && ++envios > 1) return ruta.abort();
    return ruta.continue();
  });
  await confirmar.click();
  await expect(page.getByText(/Se frenó en/)).toBeVisible();
  await captura(page, "08-frenado");
  await page.unroute("**/plataforma/cadenas/**");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("Listo, la cadena quedó borrada.")).toBeVisible();
  await captura(page, "07-borrando");

  await page.goto(detalle);
  await expect(page.getByText("No queda ningún dato de la cadena ni de sus personas.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: /Reactivar|Suspender|Dar de baja/ })).toHaveCount(0);
  await captura(page, "09-borrada");

  await page.goto("/plataforma?bajas=1");
  await expect(page.locator("tr", { hasText: nombre })).toContainText("Borrada el");
  await captura(page, "01-cadenas");

  await page.goto("/plataforma/registro");
  await expect(page.locator("tr", { hasText: nombre }).filter({ hasText: "Terminó el borrado" })).toBeVisible();
  await captura(page, "10-registro");
});
