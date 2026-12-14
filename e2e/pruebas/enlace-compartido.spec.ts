import { expect, test } from "@playwright/test";
import { boton, campo, clienteComo, CADENA_NORTE, ingresar, pestana } from "./apoyo";

/** C-31: el socio crea un enlace desde la app y lo corta. La página pública se prueba en `panel/`. */

const CAPTURAS = process.env.CAPTURAS;
const SOCIA = "socio.centro@ejemplo.test";

test.afterAll(async () => {
  const cliente = await clienteComo(SOCIA);
  await cliente.rpc("retirar_consentimiento", { p_gimnasio: CADENA_NORTE, p_tipo: "compartir_profesional" });
});

test("activar el permiso, crear un enlace y revocarlo", async ({ page }) => {
  const foto = async (nombre: string) => {
    if (!CAPTURAS) return;
    // Da tiempo a que termine la transición de la pantalla.
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${CAPTURAS}/app-${nombre}.png` });
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await ingresar(page, SOCIA);
  await pestana(page, "Perfil");
  await boton(page, "Compartir con un profesional").click();
  await expect(boton(page, "Activar permiso")).toBeVisible();
  await foto("sin-permiso");
  await boton(page, "Activar permiso").click();
  // La base de la prueba puede traer enlaces viejos ya cortados: solo se exige que no haya vigentes.
  await expect(boton(page, "Crear enlace")).toBeVisible();
  await expect(page.getByText("Vigente", { exact: true })).toHaveCount(0);
  await foto("lista-vacia");

  await boton(page, "Crear enlace").click();
  await expect(campo(page, "Desde")).toBeVisible();
  await foto("nuevo");
  await boton(page, "Crear enlace").last().click();
  await expect(page.getByText(/\/compartido\/[A-Za-z0-9_-]{43}$/)).toBeVisible();
  await foto("creado");

  await boton(page, /^Listo$/).click();
  await expect(page.getByText("Vigente", { exact: true })).toBeVisible();
  await foto("lista");
  await boton(page, /^Revocar$/).click();
  await expect(page.getByText("¿Revocar este enlace?")).toBeVisible();
  await foto("confirmar");
  await boton(page, "Revocar enlace").click();
  await expect(page.getByText("Vigente", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Revocado", { exact: true }).first()).toBeVisible();
  await foto("revocado");
});
