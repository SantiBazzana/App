import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { boton, ingresar, pestana } from "./apoyo";

// socio.centro tiene entrenamientos en el seed.
const EMAIL = "socio.centro@ejemplo.test";

test("exportar el historial de entrenamiento en CSV", async ({ page }) => {
  await ingresar(page, EMAIL);
  await pestana(page, "Perfil");
  await boton(page, "Exportar mi historial").click();

  const descarga = page.waitForEvent("download");
  await boton(page, "Exportar CSV").click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/\.csv$/);
  const csv = await readFile((await archivo.path())!, "utf8");
  const [encabezado, ...filas] = csv.trim().split(/\r?\n/);
  expect(encabezado).toMatch(/^Fecha;Entrenamiento;Ejercicio;/);
  expect(filas.length).toBeGreaterThan(0);
});
