import { expect, test } from "@playwright/test";
import { boton, clienteComo, campo, hoyLocal, ingresar, pestana } from "./apoyo";

const EMAIL = "socio.norte@ejemplo.test";

test("registro manual de una comida en el diario", async ({ page }) => {
  const desde = new Date().toISOString();
  await ingresar(page, EMAIL);
  await pestana(page, "Nutrición");

  // En una base recién creada el socio todavía no activó el registro nutricional (consentimiento).
  const agregar = page.getByRole("button", { name: "Agregar en Merienda" });
  const activar = boton(page, /^Activar$/);
  await expect(agregar.or(activar)).toBeVisible();
  if (await activar.isVisible()) await activar.click();

  await agregar.click();
  await campo(page, "Buscá un alimento o comida").fill("banana");
  await page.getByRole("button", { name: /^Banana,/ }).click();
  await boton(page, "Agregar a Merienda").click();

  await expect(page).toHaveURL(/\/nutricion$/);
  // Puede haber otras bananas de corridas anteriores: lo que cuenta es la fila nueva en la base.
  await expect(page.getByRole("button", { name: /^Banana, 1 unidad/ }).first()).toBeVisible();

  const socio = await clienteComo(EMAIL);
  // El ítem nuevo cuelga del registro de la merienda de hoy (que puede existir de antes).
  const { data } = await socio
    .from("item_registro_comida")
    .select("nombre, gramos, registro_comida!inner(momento, fecha_local)")
    .eq("registro_comida.fecha_local", hoyLocal())
    .eq("registro_comida.momento", "merienda")
    .gte("creado_en", desde);
  expect(data).toEqual([expect.objectContaining({ nombre: "Banana", gramos: 120 })]);
});
