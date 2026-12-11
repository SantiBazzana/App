import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../entorno.mjs";

/**
 * C-40 (tarea 3.6, spec seguimiento-del-entrenador): la entrenadora abre la ficha de un socio que le
 * comparte, ve un entrenamiento, lo comenta, edita y borra su comentario; cuando el socio retira el
 * consentimiento, la ficha deja de mostrarse. Datos ficticios creados y borrados por la prueba.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * Necesita SUPABASE_SERVICE_ROLE_KEY (local) para preparar el consentimiento y el entrenamiento.
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const SEDE_CENTRO = "c0000000-0000-4000-8000-000000000001";
const SANTIAGO = "a0000000-0000-4000-8000-000000000009";
const PRESS_BANCA = "f1000000-0000-4000-8000-000000000001";
const ENTRENO = "e4e40000-0000-4000-8000-000000000001";
const EJ = "e4e40000-0000-4000-8000-000000000101";
const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const servicio = () => createClient(SUPABASE_URL, claveServicio, { auth: { persistSession: false, autoRefreshToken: false } });

const main = (page: Page) => page.locator("main:visible");
const dialogo = (page: Page) => page.locator("dialog[open]");

async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
}

async function limpiar() {
  const s = servicio();
  await s.from("comentario").delete().eq("entrenamiento_id", ENTRENO);
  await s.from("entrenamiento").delete().eq("id", ENTRENO);
  await s.from("consentimiento").delete().eq("usuario_id", SANTIAGO).eq("gimnasio_id", GIMNASIO_NORTE).eq("tipo", "compartir_entrenador");
}

test.describe("Seguimiento del entrenador", () => {
  test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local) para preparar los datos.");

  test.beforeAll(async () => {
    await limpiar();
    const s = servicio();
    const hace = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
    const c = await s.from("consentimiento").insert({ usuario_id: SANTIAGO, gimnasio_id: GIMNASIO_NORTE, tipo: "compartir_entrenador", version_texto: "v-e2e-c40" });
    if (c.error) throw c.error;
    const e = await s.from("entrenamiento").insert({
      id: ENTRENO, usuario_id: SANTIAGO, gimnasio_id: GIMNASIO_NORTE, sede_id: SEDE_CENTRO, dispositivo_id: "e2e-c40", version: 1,
      titulo: "Empuje E2E", notas: "Me costó la última serie", inicio: hace(26), fin: hace(25), visible_entrenador: true,
    });
    if (e.error) throw e.error;
    const d = await s.from("ejercicio_de_entrenamiento").insert({ id: EJ, entrenamiento_id: ENTRENO, ejercicio_id: PRESS_BANCA, orden: 1 });
    if (d.error) throw d.error;
    const r = await s.from("serie_registrada").insert([
      { ejercicio_entrenamiento_id: EJ, numero: 1, tipo_serie: "calentamiento", peso_kg: 40, reps: 10, completada: true, completada_en: hace(25.8) },
      { ejercicio_entrenamiento_id: EJ, numero: 2, tipo_serie: "normal", peso_kg: 80, reps: 5, rpe: 8, completada: true, completada_en: hace(25.5) },
    ]);
    if (r.error) throw r.error;
  });

  test.afterAll(limpiar);

  test("abre la ficha, comenta y deja de verla cuando el socio retira el consentimiento", async ({ page }) => {
    await ingresar(page, "entrenador.centro@ejemplo.test");
    await page.goto(`${NORTE}/socios`);
    await main(page).getByRole("link", { name: /Abrir la ficha de Santiago/ }).click();
    await expect(main(page).getByRole("heading", { level: 1 })).toContainText("Santiago");
    await expect(main(page).getByText("No ves medidas, fotos ni nutrición.", { exact: false })).toBeVisible();

    await main(page).getByRole("link", { name: "Abrir Empuje E2E" }).click();
    await expect(main(page).getByRole("heading", { name: "Empuje E2E" })).toBeVisible();
    await expect(main(page).getByText("Me costó la última serie")).toBeVisible();
    await expect(main(page).getByText("Las fotos de los entrenamientos no se comparten con el entrenador.")).toBeVisible();

    await main(page).getByLabel("Nuevo comentario").fill("Buen trabajo, sostené la técnica");
    await main(page).getByRole("button", { name: "Comentar" }).click();
    await expect(main(page).getByText("Buen trabajo, sostené la técnica")).toBeVisible();

    await main(page).getByRole("button", { name: "Editar" }).click();
    await main(page).getByLabel("Editar comentario").fill("Muy buen trabajo, sostené la técnica");
    await main(page).getByRole("button", { name: "Guardar" }).click();
    await expect(main(page).getByText("Muy buen trabajo, sostené la técnica")).toBeVisible();
    await expect(main(page).getByText("· editado")).toBeVisible();

    await main(page).getByRole("button", { name: "Borrar" }).click();
    await dialogo(page).getByRole("button", { name: "Borrar" }).click();
    await expect(main(page).getByText("Muy buen trabajo, sostené la técnica")).toHaveCount(0);

    // El socio retira el consentimiento: corte inmediato (RN-CO-03).
    const retiro = await servicio()
      .from("consentimiento")
      .update({ retirado_en: new Date().toISOString() })
      .eq("usuario_id", SANTIAGO)
      .eq("gimnasio_id", GIMNASIO_NORTE)
      .eq("tipo", "compartir_entrenador")
      .is("retirado_en", null);
    if (retiro.error) throw retiro.error;

    await main(page).getByLabel("Nuevo comentario").fill("¿Llegó?");
    await main(page).getByRole("button", { name: "Comentar" }).click();
    await expect(main(page).getByText("No se envió el comentario.", { exact: false })).toBeVisible();

    await page.goto(`${NORTE}/socios/${SANTIAGO}`);
    await expect(main(page).getByRole("heading", { name: "Este socio no te comparte sus entrenamientos" })).toBeVisible();
  });
});
