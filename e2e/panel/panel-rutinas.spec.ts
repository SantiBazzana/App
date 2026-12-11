import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, SUPABASE_URL } from "../entorno.mjs";

/**
 * C-39 (spec rutinas-en-el-panel): la entrenadora del seed arma una plantilla y la asigna a dos socios;
 * la socia la ve en la app (`rutinas_de_la_app`); la admin de Centro la ve en Asignaciones; la
 * entrenadora desactiva una y la socia deja de verla.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * Usa solo las cuentas ficticias del seed. Los socios comparten su progreso con su propia cuenta al
 * empezar y lo retiran al final; la entrenadora borra las rutinas que creó la prueba.
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const SUFIJO = Date.now().toString(36);
const PLANTILLA = `Piernas e2e ${SUFIJO}`;
const SOCIOS = ["socio.centro@ejemplo.test", "socio.dos.cadenas@ejemplo.test"];

const main = (page: Page) => page.locator("main:visible");
const dialogo = (page: Page) => page.locator("dialog[open]");

async function cliente(email: string): Promise<SupabaseClient> {
  const c = createClient(SUPABASE_URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
  const ingreso = await c.auth.signInWithPassword({ email, password: CONTRASENA });
  if (ingreso.error) throw ingreso.error;
  return c;
}

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
}

/** Nombres de las rutinas asignadas que la socia ve en la app. */
async function asignadasEnLaApp(email: string): Promise<string[]> {
  const socia = await cliente(email);
  const r = await socia.rpc("rutinas_de_la_app", { p_gimnasio: GIMNASIO_NORTE });
  if (r.error) throw r.error;
  const filas: { nombre: string; asignada: boolean }[] = r.data ?? [];
  return filas.filter((f) => f.asignada).map((f) => f.nombre);
}

test.describe("Rutinas (entrenadora)", () => {
  test.beforeAll(async () => {
    for (const email of SOCIOS) {
      const socio = await cliente(email);
      const r = await socio.rpc("otorgar_consentimiento", { p_gimnasio: GIMNASIO_NORTE, p_tipo: "compartir_entrenador", p_version: "v-e2e" });
      if (r.error) throw r.error;
    }
  });

  test.afterAll(async () => {
    const entrenadora = await cliente("entrenador.centro@ejemplo.test");
    const propias = await entrenadora.from("rutina").select("id").eq("gimnasio_id", GIMNASIO_NORTE).like("nombre", `${PLANTILLA}%`).is("borrado_en", null);
    if (propias.error) throw propias.error;
    for (const { id } of propias.data ?? []) {
      const b = await entrenadora.rpc("borrar_rutina_panel", { p_rutina: id });
      if (b.error) throw b.error;
    }
    for (const email of SOCIOS) {
      const socio = await cliente(email);
      const r = await socio.rpc("retirar_consentimiento", { p_gimnasio: GIMNASIO_NORTE, p_tipo: "compartir_entrenador" });
      if (r.error) throw r.error;
    }
  });

  test("crea una plantilla, la asigna a dos socios y desactiva una asignación", async ({ browser }) => {
    const page = await browser.newPage();
    await ingresar(page, "entrenador.centro@ejemplo.test");
    await page.getByRole("navigation").getByRole("link", { name: "Rutinas" }).click();
    await expect(main(page).getByRole("heading", { name: "Rutinas", level: 1 })).toBeVisible();

    // Plantilla nueva con un ejercicio.
    await main(page).getByRole("link", { name: "Nueva rutina" }).click();
    await expect(main(page).getByRole("heading", { name: "Nueva rutina", level: 1 })).toBeVisible();
    await main(page).getByLabel("Nombre", { exact: true }).fill(PLANTILLA);
    await main(page).getByRole("combobox", { name: "Tipo" }).selectOption("plantilla_entrenador");
    await main(page).getByRole("button", { name: "Agregar ejercicios" }).click();
    await dialogo(page).getByRole("searchbox").fill("sentadi");
    await dialogo(page).locator("label.opcion").filter({ hasText: "Sentadilla con barra" }).click();
    await dialogo(page).getByRole("button", { name: "Agregar 1" }).click();
    await main(page).getByLabel("Series · Sentadilla con barra").fill("4");
    await main(page).getByRole("button", { name: "Guardar" }).click();
    await expect(main(page).getByRole("heading", { name: PLANTILLA, level: 1 })).toBeVisible();
    await expect(main(page).getByText("Sentadilla con barra", { exact: true })).toBeVisible();

    // Asignarla a dos socios: una rutina por socio.
    // Navegar por URL: el listado que Next deja oculto también tiene enlaces «Asignar».
    await page.goto(`${page.url()}/asignar`);
    await expect(main(page).getByRole("heading", { name: `Asignar «${PLANTILLA}»` })).toBeVisible();
    await main(page).locator("label.opcion").filter({ hasText: "Santiago Socio Centro" }).click();
    await main(page).locator("label.opcion").filter({ hasText: "Dolores Socia Dos Cadenas" }).click();
    await expect(main(page).getByText(`${PLANTILLA} · Dolores S.`)).toBeVisible();
    await main(page).getByRole("button", { name: "Asignar a 2 socios" }).click();
    await expect(page).toHaveURL(/pestana=mis-asignaciones/);
    await expect(main(page).getByRole("row").filter({ hasText: `${PLANTILLA} · Santiago S.` })).toBeVisible();
    await expect(main(page).getByRole("row").filter({ hasText: `${PLANTILLA} · Dolores S.` })).toBeVisible();

    // La socia la ve en la app.
    expect(await asignadasEnLaApp("socio.dos.cadenas@ejemplo.test")).toContain(`${PLANTILLA} · Dolores S.`);

    // La admin de Centro la ve en Asignaciones (solo lectura).
    const admin = await browser.newPage();
    await ingresar(admin, "admin.centro1@ejemplo.test");
    await admin.goto(`${NORTE}/rutinas/asignaciones`);
    const fila = main(admin).getByRole("row").filter({ hasText: `${PLANTILLA} · Dolores S.` });
    await expect(fila).toBeVisible();
    await expect(fila.getByText("Elena E.")).toBeVisible();
    await expect(main(admin).getByRole("button", { name: /Desactivar/ })).toHaveCount(0);
    await admin.close();

    // La entrenadora desactiva la de Dolores y la socia deja de verla.
    await main(page).getByRole("button", { name: "Desactivar la asignación de Dolores S." }).first().click();
    await dialogo(page).getByRole("button", { name: "Desactivar" }).click();
    await expect(dialogo(page).getByText("Listo, desactivamos la asignación.")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.reload();
    await expect(main(page).getByRole("row").filter({ hasText: `${PLANTILLA} · Dolores S.` })).toHaveCount(0);
    expect(await asignadasEnLaApp("socio.dos.cadenas@ejemplo.test")).not.toContain(`${PLANTILLA} · Dolores S.`);
    await page.close();
  });
});
