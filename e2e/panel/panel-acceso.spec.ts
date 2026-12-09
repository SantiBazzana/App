import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../entorno.mjs";

/**
 * C-35 (tarea 6.1, spec panel-del-gimnasio): acceso al panel del gimnasio de punta a punta, con las
 * cuentas ficticias del seed (`supabase/seed.sql`).
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";

async function ingresar(page: Page, email: string, siguiente = ""): Promise<void> {
  await page.goto(`/login${siguiente ? `?siguiente=${encodeURIComponent(siguiente)}` : ""}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
}

// Con cacheComponents, Next deja montadas (ocultas) las rutas anteriores: solo lo visible.
const navegacion = (page: Page) => page.locator(`nav[aria-label="Secciones del panel"]:visible`);

test.describe("Requirement: Acceso al panel de una cadena", () => {
  test("Sin sesión: va al ingreso y vuelve a la ruta pedida", async ({ page }) => {
    await page.goto(NORTE);
    await expect(page).toHaveURL(/\/login\?siguiente=%2Fpanel%2Fcadena-norte$/);
    await page.getByLabel("Email").fill("admin.centro1@ejemplo.test");
    await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
    await expect(page.getByRole("heading", { name: "Hola, Ana" })).toBeVisible();
  });

  test("Administradora de su cadena: Inicio con su rol y su sede", async ({ page }) => {
    await ingresar(page, "admin.centro1@ejemplo.test");
    await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
    await expect(page.locator(".persona:visible")).toContainText("Admin de sede");
    await expect(navegacion(page).getByRole("link", { name: "Inicio" })).toHaveAttribute("aria-current", "page");
    await expect(navegacion(page).getByText("Equipo")).toBeVisible();
    await expect(navegacion(page).getByText("Marca")).toHaveCount(0);
  });

  test("Entrenadora: solo Inicio, Socios, Rutinas y Avisos", async ({ page }) => {
    await ingresar(page, "entrenador.centro@ejemplo.test");
    await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
    const nav = navegacion(page);
    await expect(nav.locator(".nav-item")).toHaveText([/^Inicio/, /^Socios/, /^Rutinas/, /^Avisos/]);
  });

  test("Administradora de otra cadena: 403 sin datos de la cadena", async ({ page }) => {
    await ingresar(page, "jefe.sur@ejemplo.test");
    await expect(page).toHaveURL(/\/panel\/cadena-sur$/);
    const respuesta = await page.goto(NORTE);
    expect(respuesta?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "No tenés acceso a esta sección" })).toBeVisible();
    await expect(page.getByText("Cadena Norte")).toHaveCount(0);
  });

  test("Cadena inexistente: el mismo 403", async ({ page }) => {
    await ingresar(page, "jefe.sur@ejemplo.test");
    await expect(page).toHaveURL(/\/panel\/cadena-sur$/);
    const respuesta = await page.goto("/panel/cadena-que-no-existe");
    expect(respuesta?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "No tenés acceso a esta sección" })).toBeVisible();
  });
});

test.describe("Requirement: Entrada al panel", () => {
  test("Socio sin rol de staff: sin acceso al panel", async ({ page }) => {
    await ingresar(page, "socio.centro@ejemplo.test");
    await expect(page.getByRole("heading", { name: "No tenés acceso al panel" })).toBeVisible();
    expect((await page.goto(NORTE))?.status()).toBe(403);
  });

  test("Superadministrador: va a la plataforma", async ({ page }) => {
    await ingresar(page, "superadmin@ejemplo.test");
    await expect(page).toHaveURL(/\/plataforma$/);
  });
});

test.describe("Requirement: Cadena activa", () => {
  const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local) para crear a la persona de dos cadenas.");

  const email = `staff.dos.cadenas.e2e.${Date.now().toString(36)}@ejemplo.test`;
  const servicio = () => createClient(SUPABASE_URL, claveServicio, { auth: { persistSession: false, autoRefreshToken: false } });
  let id = "";

  test.beforeAll(async () => {
    const s = servicio();
    const r = await s.auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true, user_metadata: { nombre: "Marina", apellido: "Prueba" } });
    if (r.error) throw r.error;
    id = r.data.user.id;
    const filas: [string, string, string][] = [
      ["b0000000-0000-4000-8000-000000000001", "entrenador", "c0000000-0000-4000-8000-000000000001"],
      ["b0000000-0000-4000-8000-000000000002", "admin_sede", "c0000000-0000-4000-8000-000000000003"],
    ];
    for (const [gimnasio, rol, sede] of filas) {
      const m = await s.from("membresia").insert({ usuario_id: id, gimnasio_id: gimnasio, rol }).select("id").single();
      if (m.error) throw m.error;
      const ms = await s.from("membresia_sede").insert({ membresia_id: m.data.id, sede_id: sede, origen: "asignada" });
      if (ms.error) throw ms.error;
    }
  });

  test.afterAll(async () => {
    if (id) await servicio().auth.admin.deleteUser(id);
  });

  test("Varias cadenas: selector, cambio de cadena y la última recordada", async ({ page }) => {
    await ingresar(page, email);
    await expect(page.getByRole("heading", { name: "¿A qué cadena querés entrar?" })).toBeVisible();
    await page.getByRole("link", { name: /Cadena Norte/ }).click();
    await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
    await expect(page.locator(".persona:visible")).toContainText("Entrenador");

    await page.getByLabel(/Cambiar de cadena/).click();
    await page.getByRole("link", { name: /Cadena Sur/ }).click();
    await expect(page).toHaveURL(/\/panel\/cadena-sur$/);
    await expect(page.locator(".persona:visible")).toContainText("Admin de sede");
    await expect(navegacion(page).getByText("Equipo")).toBeVisible();

    // La entrada recuerda la última cadena.
    await page.goto("/panel");
    await expect(page).toHaveURL(/\/panel\/cadena-sur$/);
  });
});
