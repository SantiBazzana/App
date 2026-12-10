import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, SUPABASE_URL } from "../entorno.mjs";

/**
 * C-38 (spec panel-del-gimnasio y modulo-maquinas-qr): el Jefe carga un ejercicio propio y una máquina
 * con ese ejercicio, imprime su QR, y la página pública del QR responde. Con el módulo apagado desde la
 * plataforma, el panel no muestra Máquinas.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * Usa solo las cuentas ficticias del seed. Lo que la prueba crea se borra al final (como el Jefe).
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const SUFIJO = Date.now().toString(36);
const EJERCICIO = `Remo e2e ${SUFIJO}`;
const MAQUINA = `Remo sentado e2e ${SUFIJO}`;
const EJERCICIO_ADMIN = `Prensa e2e ${SUFIJO}`;

const main = (page: Page) => page.locator("main:visible");
const dialogo = (page: Page) => page.locator("dialog[open]");

async function ingresar(page: Page, email: string, destino: RegExp): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(destino);
}

/** Si una prueba se cortó a la mitad, borra (lógicamente, como el Jefe) lo que dejó. */
async function limpiar(): Promise<void> {
  const jefe = createClient(SUPABASE_URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
  const ingreso = await jefe.auth.signInWithPassword({ email: "jefe.norte@ejemplo.test", password: CONTRASENA });
  if (ingreso.error) throw ingreso.error;
  const ahora = new Date().toISOString();
  const m = await jefe.from("maquina").update({ borrado_en: ahora }).eq("gimnasio_id", GIMNASIO_NORTE).eq("nombre", MAQUINA).is("borrado_en", null);
  if (m.error) throw m.error;
  const e = await jefe.from("ejercicio").update({ borrado_en: ahora }).eq("gimnasio_id", GIMNASIO_NORTE).in("nombre", [EJERCICIO, EJERCICIO_ADMIN]).is("borrado_en", null);
  if (e.error) throw e.error;
}

test.describe("Biblioteca (Jefe de Administradores)", () => {
  test.afterAll(limpiar);

  test("crea un ejercicio y una máquina con ese ejercicio, imprime el QR y lo borra", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test", new RegExp(`${NORTE}$`));
    await page.getByRole("navigation").getByRole("link", { name: "Biblioteca" }).click();
    await expect(main(page).getByRole("heading", { name: "Biblioteca", level: 1 })).toBeVisible();

    // Ejercicio del gimnasio.
    await main(page).getByRole("button", { name: "Nuevo ejercicio" }).first().click();
    await dialogo(page).getByLabel("Nombre").fill(EJERCICIO);
    await dialogo(page).getByLabel("Equipamiento").selectOption("maquina");
    await dialogo(page).getByLabel("Músculo primario").selectOption("dorsales");
    await dialogo(page).getByRole("button", { name: "Guardar ejercicio" }).click();
    await expect(dialogo(page).getByText("Listo, guardamos el ejercicio.")).toBeVisible();
    await page.keyboard.press("Escape");
    await main(page).getByRole("searchbox", { name: "Buscar por nombre" }).fill(EJERCICIO);
    await main(page).getByRole("searchbox", { name: "Buscar por nombre" }).press("Enter");
    await expect(main(page).getByRole("row").filter({ hasText: EJERCICIO })).toBeVisible();

    // Máquina con ese ejercicio.
    await main(page).getByRole("link", { name: /Máquinas/ }).click();
    await main(page).getByRole("button", { name: "Nueva máquina" }).first().click();
    await dialogo(page).getByLabel("Nombre").fill(MAQUINA);
    await dialogo(page).getByLabel("Sede").selectOption({ label: "Centro" });
    await dialogo(page).getByLabel("Ubicación").fill("Planta alta");
    await dialogo(page).getByPlaceholder("Buscar ejercicios para sumar").fill(`e2e ${SUFIJO}`);
    await dialogo(page).getByRole("button", { name: `Sumar ${EJERCICIO}` }).click();
    await expect(dialogo(page).getByRole("button", { name: `Quitar ${EJERCICIO}` })).toBeVisible();
    await dialogo(page).getByRole("button", { name: "Guardar" }).click();
    await expect(dialogo(page).getByText("Listo, guardamos la máquina.")).toBeVisible();
    await page.keyboard.press("Escape");
    const tarjeta = main(page).locator("article").filter({ hasText: MAQUINA });
    await expect(tarjeta.getByText("1 ejercicio")).toBeVisible();

    // Hoja de QR: una etiqueta con el código legible; la página pública del QR lo muestra.
    await tarjeta.getByRole("link", { name: "Imprimir QR" }).click();
    await expect(main(page).getByRole("heading", { name: `QR de ${MAQUINA}` })).toBeVisible();
    const codigo = (await main(page).locator(".etiqueta-qr .codigo").first().innerText()).replace(/\s/g, "");
    expect(codigo).toMatch(/^[A-HJ-NP-Z2-9]{12}$/);
    await page.goto(`/m/${codigo}`);
    await expect(page.getByRole("heading", { name: "Escaneá este código desde la app de tu gimnasio" })).toBeVisible();

    // Borrar la máquina y el ejercicio.
    await page.goto(`${NORTE}/biblioteca?vista=maquinas`);
    await main(page).locator("article").filter({ hasText: MAQUINA }).getByRole("button", { name: "Editar" }).click();
    await dialogo(page).getByRole("button", { name: "Borrar máquina" }).click();
    // El borrado es un diálogo dentro del de editar.
    await dialogo(page).last().getByRole("button", { name: "Borrar máquina" }).click();
    await expect(dialogo(page).last().getByText("Listo, borramos la máquina.")).toBeVisible();
    await page.goto(`${NORTE}/biblioteca?q=${encodeURIComponent(EJERCICIO)}`);
    await main(page).getByRole("button", { name: `Borrar ${EJERCICIO}` }).click();
    await dialogo(page).getByRole("button", { name: "Borrar ejercicio" }).click();
    await expect(dialogo(page).getByText("Listo, borramos el ejercicio.")).toBeVisible();
  });
});

test.describe("Biblioteca (otros roles)", () => {
  test.afterAll(limpiar);

  test("la admin de Centro crea un ejercicio del gimnasio", async ({ page }) => {
    await ingresar(page, "admin.centro1@ejemplo.test", new RegExp(`${NORTE}$`));
    await page.goto(`${NORTE}/biblioteca`);
    await main(page).getByRole("button", { name: "Nuevo ejercicio" }).first().click();
    await dialogo(page).getByLabel("Nombre").fill(EJERCICIO_ADMIN);
    await dialogo(page).getByLabel("Músculo primario").selectOption("cuadriceps");
    await dialogo(page).getByRole("button", { name: "Guardar ejercicio" }).click();
    await expect(dialogo(page).getByText("Listo, guardamos el ejercicio.")).toBeVisible();
  });

  test("el Jefe de Sur, sin el módulo, no ve Máquinas", async ({ page }) => {
    await ingresar(page, "jefe.sur@ejemplo.test", /\/panel\/cadena-sur$/);
    await page.goto("/panel/cadena-sur/biblioteca");
    await expect(main(page).getByRole("heading", { name: "Biblioteca", level: 1 })).toBeVisible();
    await expect(main(page).getByRole("button", { name: "Nueva máquina" })).toHaveCount(0);
    await expect(main(page).getByRole("link", { name: /Máquinas/ })).toHaveCount(0);
  });

  test("el entrenador no ve Biblioteca y la URL directa da 403", async ({ page }) => {
    await ingresar(page, "entrenador.centro@ejemplo.test", new RegExp(`${NORTE}$`));
    await expect(page.getByRole("navigation").getByRole("link", { name: "Biblioteca" })).toHaveCount(0);
    await page.goto(`${NORTE}/biblioteca`);
    await expect(main(page).getByText("No tenés acceso a esta sección")).toBeVisible();
  });
});

test.describe("Módulo de máquinas (superadministrador)", () => {
  test.afterAll(async () => {
    // Deja el módulo de Norte encendido, como en el seed.
    const sa = createClient(SUPABASE_URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
    const ingreso = await sa.auth.signInWithPassword({ email: "superadmin@ejemplo.test", password: CONTRASENA });
    if (ingreso.error) throw ingreso.error;
    const r = await sa.rpc("admin_plataforma_modulo_maquinas", { p_gimnasio: GIMNASIO_NORTE, p_activo: true });
    if (r.error) throw r.error;
  });

  test("apagado, el panel de la cadena no muestra Máquinas; encendido, vuelve", async ({ page, browser }) => {
    await ingresar(page, "superadmin@ejemplo.test", /\/plataforma$/);
    await page.goto(`/plataforma/cadenas/${GIMNASIO_NORTE}`);
    const interruptor = main(page).getByRole("switch", { name: "Máquinas con QR" });
    await expect(interruptor).toHaveAttribute("aria-checked", "true");
    await interruptor.click();
    await expect(page.getByRole("alertdialog")).toContainText("No se borra nada");
    await page.getByRole("alertdialog").getByRole("button", { name: "Apagar el módulo" }).click();
    await expect(main(page).getByText("Listo, apagamos el módulo de máquinas.")).toBeVisible();
    await expect(main(page).getByRole("switch", { name: "Máquinas con QR" })).toHaveAttribute("aria-checked", "false");

    const jefe = await browser.newPage();
    await ingresar(jefe, "jefe.norte@ejemplo.test", new RegExp(`${NORTE}$`));
    await jefe.goto(`${NORTE}/biblioteca`);
    await expect(main(jefe).getByRole("heading", { name: "Biblioteca", level: 1 })).toBeVisible();
    await expect(main(jefe).getByRole("button", { name: "Nueva máquina" })).toHaveCount(0);
    await expect(main(jefe).getByRole("link", { name: /Máquinas/ })).toHaveCount(0);
    await jefe.close();

    await main(page).getByRole("switch", { name: "Máquinas con QR" }).click();
    await expect(main(page).getByText("Listo, encendimos el módulo de máquinas.")).toBeVisible();
    await expect(main(page).getByRole("switch", { name: "Máquinas con QR" })).toHaveAttribute("aria-checked", "true");
  });
});
