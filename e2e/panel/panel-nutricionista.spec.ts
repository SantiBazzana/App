import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, SUPABASE_URL } from "../entorno.mjs";

/**
 * C-55 (tarea 3.5): el Jefe suma una nutricionista, el socio la elige, ella publica una dieta y,
 * cuando el socio deja de compartir, pierde el acceso. Datos ficticios creados y borrados por la prueba.
 * Lo que el socio hace desde la app (elegir y cortar) se hace acá contra la misma base, con su sesión.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const SANTIAGO = "a0000000-0000-4000-8000-000000000009";
const EMAIL = "nutri.e2e.c55@ejemplo.test";
const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };
const servicio = () => createClient(SUPABASE_URL, claveServicio, sinSesion);

const main = (page: Page) => page.locator("main:visible");
const dialogo = (page: Page) => page.locator("dialog[open]");

async function ingresar(page: Page, email: string): Promise<void> {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
}

async function comoSocio() {
  const cliente = createClient(SUPABASE_URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email: "socio.centro@ejemplo.test", password: CONTRASENA });
  if (error) throw error;
  return cliente;
}

async function idDeLaNutricionista(): Promise<string | null> {
  const { data } = await servicio().auth.admin.listUsers({ perPage: 1000 });
  return data.users.find((u) => u.email === EMAIL)?.id ?? null;
}

async function limpiar() {
  const s = servicio();
  await s.from("dieta").delete().eq("socio_id", SANTIAGO);
  await s.from("vinculo_nutricionista").delete().eq("socio_id", SANTIAGO);
  await s.from("notificacion").delete().eq("usuario_id", SANTIAGO).in("tipo", ["dieta", "meta_nutricionista"]);
  await s.from("consentimiento").delete().eq("usuario_id", SANTIAGO).eq("tipo", "compartir_nutricionista");
  const id = await idDeLaNutricionista();
  if (id) await s.auth.admin.deleteUser(id);
}

test.describe("Nutricionista de la cadena", () => {
  test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local) para preparar los datos.");
  test.beforeAll(limpiar);
  test.afterAll(limpiar);

  test("la suman, la eligen, publica una dieta y deja de ver al socio cuando corta", async ({ page }) => {
    await ingresar(page, "jefe.norte@ejemplo.test");
    await page.goto(`${NORTE}/equipo`);
    await main(page).getByRole("button", { name: "Sumar al equipo" }).click();
    await dialogo(page).getByLabel("Nombre").fill("Nadia Nutrición");
    await dialogo(page).getByLabel("Email").fill(EMAIL);
    await dialogo(page).getByLabel("Rol").selectOption("nutricionista");
    await dialogo(page).getByLabel("Sede").selectOption({ label: "Centro" });
    await dialogo(page).getByRole("button", { name: "Sumar y avisarle" }).click();
    await expect(dialogo(page).getByText(`Le mandamos un mail a ${EMAIL}`, { exact: false })).toBeVisible();

    // La cuenta se crea sin contraseña (le llega por mail): se le pone una para la prueba.
    const nutriId = (await idDeLaNutricionista())!;
    const cambio = await servicio().auth.admin.updateUserById(nutriId, { password: CONTRASENA, email_confirm: true });
    if (cambio.error) throw cambio.error;

    const socio = await comoSocio();
    for (const p_tipo of ["registro_nutricional", "compartir_nutricionista"]) {
      const otorgado = await socio.rpc("otorgar_consentimiento", { p_gimnasio: GIMNASIO_NORTE, p_tipo, p_version: "v-e2e-c55" });
      if (otorgado.error) throw otorgado.error;
    }
    const elegido = await socio.rpc("elegir_nutricionista", { p_gimnasio: GIMNASIO_NORTE, p_nutricionista: nutriId });
    expect(elegido.error).toBeNull();

    await ingresar(page, EMAIL);
    await page.goto(`${NORTE}/nutricion`);
    await main(page).getByRole("link", { name: /Abrir la ficha de Santiago/ }).click();
    await main(page).getByRole("link", { name: "Armar dieta" }).click();
    await expect(main(page).getByRole("heading", { level: 1 })).toContainText("Dieta de Santiago");
    await main(page).locator("#dieta-nombre").fill("Plan E2E");
    await main(page).getByRole("button", { name: "Agregar al desayuno" }).click();
    await dialogo(page).locator("#nutri-libre").fill("Fruta de estación");
    await dialogo(page).locator("#nutri-libre-cantidad").fill("a gusto");
    await dialogo(page).getByRole("button", { name: "Agregar", exact: true }).last().click();
    await main(page).getByRole("button", { name: "Publicar" }).click();
    await dialogo(page).getByRole("button", { name: "Publicar" }).click();
    await expect(main(page).getByText("Publicada el", { exact: false }).first()).toBeVisible();

    const dieta = await socio.rpc("mi_dieta", { p_gimnasio: GIMNASIO_NORTE });
    expect(dieta.data).toMatchObject({ seguimiento: true, dieta: { nombre: "Plan E2E" } });

    const ficha = `${NORTE}/nutricion/${SANTIAGO}`;
    const corte = await socio.rpc("retirar_consentimiento", { p_gimnasio: GIMNASIO_NORTE, p_tipo: "compartir_nutricionista" });
    expect(corte.error).toBeNull();
    await page.goto(ficha);
    await expect(main(page).getByText("No podés ver a esta persona")).toBeVisible();
  });
});
