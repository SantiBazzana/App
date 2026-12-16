import { expect, test, type Page } from "@playwright/test";

/**
 * C-44 (spec plataforma-superadmin, catalogo-global y auditoria-de-consentimientos): la sección
 * `(plataforma)` de punta a punta con las cuentas ficticias del seed (`supabase/seed.sql`).
 */

const CONTRASENA = "Desarrollo123!";
const corrida = Date.now().toString(36);

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

test.describe("Requirement: Acceso exclusivo del superadministrador", () => {
  test("un Jefe de cadena recibe 403 en el catálogo global y en los consentimientos", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test");
    await expect(page).toHaveURL(/\/panel\/cadena-norte$/);
    for (const ruta of ["/plataforma/ejercicios", "/plataforma/alimentos", "/plataforma/consentimientos"]) {
      const respuesta = await page.goto(ruta);
      expect(respuesta?.status()).toBe(403);
    }
  });
});

test.describe("Requirement: Ciclo de vida de una cadena", () => {
  test("crea una cadena con IA, la apaga, la da de baja con el identificador y la reactiva", async ({ page }) => {
    const slug = `e2e-${corrida}`;
    await ingresar(page, "superadmin@ejemplo.test");
    await page.goto("/plataforma/cadenas/nueva");
    await page.getByLabel("Nombre de la cadena").fill(`Cadena E2E ${corrida}`);
    await page.getByLabel("Identificador").fill(slug);
    await page.getByRole("switch", { name: "Análisis de comidas con IA" }).click();
    await page.getByRole("button", { name: "Crear cadena" }).click();
    await expect(page).toHaveURL(/\/plataforma\/cadenas\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: new RegExp(`Cadena E2E ${corrida}`) })).toBeVisible();
    await expect(page.getByText("Encendido", { exact: true })).toBeVisible();

    // Apagar la IA pide confirmación y no borra nada.
    await page.getByRole("switch", { name: "Los socios pueden analizar fotos de sus comidas" }).click();
    await page.getByRole("button", { name: "Apagar la IA" }).click();
    await expect(page.getByText("Listo, apagamos el análisis con IA.")).toBeVisible();

    // La baja pide escribir el identificador.
    await page.getByRole("button", { name: "Dar de baja…" }).click();
    const confirmar = page.getByRole("button", { name: "Dar de baja la cadena" });
    await expect(confirmar).toBeDisabled();
    await page.getByLabel(/Para confirmar, escribí el identificador/).fill(slug.slice(0, -1));
    await expect(page.getByText("No coincide con el identificador de la cadena.")).toBeVisible();
    await expect(confirmar).toBeDisabled();
    await page.getByLabel(/Para confirmar, escribí el identificador/).fill(slug);
    await confirmar.click();
    await expect(page.getByText("Los socios ya recibieron el aviso")).toBeVisible();

    await page.getByRole("button", { name: "Reactivar cadena" }).click();
    await expect(page.getByRole("button", { name: "Suspender cadena" })).toBeVisible();
  });
});

test.describe("Requirement: Catálogo global de ejercicios y alimentos", () => {
  test("crea, edita y borra un ejercicio global", async ({ page }) => {
    const nombre = `Remo E2E ${corrida}`;
    await ingresar(page, "superadmin@ejemplo.test");
    await page.goto("/plataforma/ejercicios/nuevo");
    await page.getByLabel("Nombre", { exact: true }).fill(nombre);
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page).toHaveURL(/\/plataforma\/ejercicios$/);

    await page.goto(`/plataforma/ejercicios?q=${encodeURIComponent(nombre)}`);
    const fila = page.locator("tr", { hasText: nombre });
    await expect(fila).toContainText("Editado acá");
    await fila.getByRole("link", { name: "Editar" }).click();
    await page.getByLabel("Instrucciones (opcional)").fill("Torso inclinado y espalda recta.");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page).toHaveURL(/\/plataforma\/ejercicios$/);

    await page.goto(`/plataforma/ejercicios?q=${encodeURIComponent(nombre)}`);
    page.once("dialog", (d) => void d.accept());
    await page.locator("tr", { hasText: nombre }).getByRole("button", { name: "Borrar" }).click();
    await expect(page).toHaveURL(/\/plataforma\/ejercicios$/);
    await page.goto(`/plataforma/ejercicios?q=${encodeURIComponent(nombre)}`);
    await expect(page.getByText("Ningún resultado con esos filtros.")).toBeVisible();
    await page.goto(`/plataforma/ejercicios?q=${encodeURIComponent(nombre)}&borrados=1`);
    await expect(page.locator("tr", { hasText: nombre })).toContainText("Borrado");
  });

  test("crea un alimento con porciones y lo verifica; un valor fuera de rango no se guarda", async ({ page }) => {
    const nombre = `Milanesa E2E ${corrida}`;
    await ingresar(page, "superadmin@ejemplo.test");
    await page.goto("/plataforma/alimentos/nuevo");
    await page.getByLabel("Nombre", { exact: true }).fill(nombre);
    await page.getByLabel("kcal", { exact: true }).fill("262");
    await page.getByLabel("Proteínas (g)").fill("19");
    await page.getByLabel("Carbohidratos (g)").fill("14");
    await page.getByLabel("Grasas (g)").fill("150");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page.getByText("Revisá los datos del formulario.")).toBeVisible();

    await page.getByLabel("Grasas (g)").fill("15");
    await page.getByRole("button", { name: "+ Agregar porción" }).click();
    await page.getByLabel("Nombre", { exact: true }).nth(1).fill("1 milanesa");
    await page.getByLabel("Gramos").fill("120");
    await page.getByRole("switch", { name: "Verificado" }).click();
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(page).toHaveURL(/\/plataforma\/alimentos$/);

    await page.goto(`/plataforma/alimentos?q=${encodeURIComponent(nombre)}`);
    await expect(page.locator("tr", { hasText: nombre })).toContainText("Verificado");
  });
});

test.describe("Requirement: Auditoría de consentimientos", () => {
  test("totales, búsqueda por email y registro de la consulta sin el email", async ({ page }) => {
    const email = `nadie.${corrida}@ejemplo.test`;
    await ingresar(page, "superadmin@ejemplo.test");
    await page.goto("/plataforma/consentimientos");
    await expect(page.getByText("Con términos vigentes")).toBeVisible();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Buscar", exact: true }).click();
    await expect(page.getByText("Esa persona no tiene consentimientos registrados.")).toBeVisible();

    await page.goto("/plataforma/registro");
    await expect(page.locator("tr", { hasText: "Consultó consentimientos" }).first()).toContainText("0 resultados");
    await expect(page.getByText(email)).toHaveCount(0);
  });
});
