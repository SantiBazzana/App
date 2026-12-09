import { expect, test } from "@playwright/test";
import { boton, campo, clienteComo, completar, ingresar, pestana } from "./apoyo";

const EMAIL = "socio.norte@ejemplo.test";

// La sesión en vivo se registra sin conexión y se manda sola al volver la red (C-15).
test("sesión sin conexión que se sincroniza al volver la red", async ({ page, context }) => {
  const desde = new Date().toISOString();
  await ingresar(page, EMAIL);

  await pestana(page, "Entrenamiento");
  await boton(page, "Empezar entrenamiento vacío").click();
  await boton(page, "+ Agregar ejercicio").click();
  await campo(page, "Buscar ejercicio").fill("press de banca");
  await page.getByRole("checkbox", { name: /^Press de banca,/ }).click();
  await boton(page, /^Agregar/).last().click();
  await expect(campo(page, "kg de la serie 1")).toBeVisible();

  // Sin conexión: dos series de 62,5 kg × 8 y terminar.
  await context.setOffline(true);
  await completar(page, "kg de la serie 1", "62.5");
  await completar(page, "Reps de la serie 1", "8");
  await page.getByRole("checkbox", { name: "Marcar la serie 1" }).click();
  await boton(page, "+ Agregar serie").click();
  await expect(campo(page, "kg de la serie 2")).toHaveValue("62,5");
  await page.getByRole("checkbox", { name: "Marcar la serie 2" }).click();
  await boton(page, "Terminar").first().click();
  await expect(page.getByText("Series marcadas: 2.")).toBeVisible();
  await boton(page, "Terminar").last().click();
  await expect(page).toHaveURL(/\/sesion\/resumen/);

  // Mientras no hay red, el servidor no lo tiene.
  const socio = await clienteComo(EMAIL);
  const consulta = () =>
    socio
      .from("entrenamiento")
      .select("id, series_total, volumen_kg")
      .gte("creado_en", desde)
      .is("borrado_en", null);
  expect((await consulta()).data).toEqual([]);

  // Vuelve la red: el entreno llega con sus dos series.
  await context.setOffline(false);
  await expect
    .poll(async () => (await consulta()).data, { message: "entrenamiento sincronizado", timeout: 30_000 })
    .toEqual([expect.objectContaining({ series_total: 2, volumen_kg: 1000 })]);
});
