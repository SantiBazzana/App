import { expect, test } from "@playwright/test";
import { boton, campo, clienteComo, ingresar, pestana } from "./apoyo";

/**
 * C-45 (spec codigo-de-barras-en-la-app): escanear un producto desde Agregar, de punta a punta contra la
 * Supabase local con Open Food Facts simulado (`OFF_MODO = "simulado"` en config.toml). La cámara es la
 * falsa de Chromium y no lee códigos: el código se escribe a mano, que es la misma búsqueda.
 *
 * Códigos del simulado: 7790742014122 completo, 7790580143701 sin tabla nutricional, otros no encontrado.
 */

const EMAIL = "socio.norte@ejemplo.test";

// Cámara falsa de Chromium: la pantalla del escáner abre (sin códigos que leer) y se escribe el código.
test.use({
  permissions: ["camera"],
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

async function abrirEscaner(page: import("@playwright/test").Page): Promise<void> {
  await ingresar(page, EMAIL);
  await pestana(page, "Nutrición");
  const agregar = page.getByRole("button", { name: "Agregar en Merienda" });
  const activar = boton(page, /^Activar$/);
  await expect(agregar.or(activar)).toBeVisible();
  if (await activar.isVisible()) await activar.click();
  await agregar.click();
  await boton(page, "Escanear código").click();
}

async function escribirCodigo(page: import("@playwright/test").Page, codigo: string): Promise<void> {
  const escribir = page.getByText("Escribir el código", { exact: true }).first();
  await expect(escribir).toBeVisible();
  await escribir.click();
  await campo(page, "Código de barras").fill(codigo);
  await boton(page, "Buscar").click();
}

test("un producto de Open Food Facts se guarda como global y se agrega a la comida", async ({ page }) => {
  await abrirEscaner(page);
  await escribirCodigo(page, "7790742014122");

  await expect(page.getByText("Crema serenísima Batir 520 3263376")).toBeVisible();
  await expect(page.getByText(/Datos de Open Food Facts \(ODbL\) · sin verificar/)).toBeVisible();
  await boton(page, "Agregar a Merienda").click();
  await expect(page).toHaveURL(/\/nutricion$/);

  const socio = await clienteComo(EMAIL);
  const { data } = await socio
    .from("alimento")
    .select("ambito, fuente, verificado, codigo_barras")
    .eq("fuente", "open_food_facts")
    .eq("codigo_barras", "7790742014122");
  expect(data).toEqual([{ ambito: "global", fuente: "open_food_facts", verificado: false, codigo_barras: "7790742014122" }]);
});

test("un producto sin tabla nutricional abre «Crear alimento» con el código y lo que falta marcado", async ({ page }) => {
  await abrirEscaner(page);
  await escribirCodigo(page, "7790580143701");

  await expect(page.getByText(/Faltan datos de este producto en Open Food Facts/)).toBeVisible();
  await expect(page.getByText("7790580143701", { exact: true })).toBeVisible();
  await expect(page.getByText("Falta", { exact: true }).first()).toBeVisible();
});

test("un producto que no está pide cargarlo con el código fijo; un código inválido se marca", async ({ page }) => {
  await abrirEscaner(page);
  await escribirCodigo(page, "7790580143702");
  await expect(page.getByText("Ese código no parece válido. Revisá los números o volvé a escanear.").first()).toBeVisible();

  await campo(page, "Código de barras").fill("7799999999992");
  await boton(page, "Buscar").click();
  await expect(page.getByText(/No encontramos este producto/)).toBeVisible();
  await expect(page.getByText("7799999999992", { exact: true })).toBeVisible();
});
