import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, MAILPIT_URL, SUPABASE_URL } from "../entorno.mjs";

/**
 * C-52 (tarea 3.4, spec autorizacion-del-tutor): los dos caminos de punta a punta. El tutor autoriza y
 * revoca desde los enlaces del mail, sin cuenta; y la admin de la sede del menor registra la firma con el
 * código de la app y la revoca.
 *
 *   pnpm --filter @app/e2e test:e2e:panel
 *
 * Necesita SUPABASE_SERVICE_ROLE_KEY (local): el panel la usa para el pedido y la prueba, para limpiar.
 */

const CONTRASENA = "Desarrollo123!";
const NORTE = "/panel/cadena-norte";
const GIMNASIO_NORTE = "b0000000-0000-4000-8000-000000000001";
const claveServicio = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };
const tutora = `tutora.${Date.now()}@ejemplo.test`;

const main = (page: Page) => page.locator("main:visible");
const captura = async (page: Page, nombre: string) => {
  const carpeta = process.env.E2E_CAPTURAS;
  if (carpeta) await page.screenshot({ path: `${carpeta}/${nombre}.png`, fullPage: true });
};

async function sesionDelMenor() {
  const cliente = createClient(SUPABASE_URL, CLAVE_PUBLICA, sinSesion);
  const { data, error } = await cliente.auth.signInWithPassword({ email: "socio.menor@ejemplo.test", password: CONTRASENA });
  if (error) throw error;
  return { cliente, id: data.user.id, jwt: data.session.access_token };
}

/** El menor vuelve a quedar como en el seed, sin autorización ni envíos del día. */
async function limpiar() {
  const { id } = await sesionDelMenor();
  const servicio = createClient(SUPABASE_URL, claveServicio, sinSesion);
  for (const tabla of ["pedido_autorizacion_tutor", "autorizacion_tutor"]) {
    const { error } = await servicio.from(tabla).delete().eq("usuario_id", id);
    if (error) throw error;
  }
  const { error } = await servicio.from("perfil_cadena").update({ tutor_autorizado_en: null }).eq("usuario_id", id);
  if (error) throw error;
}

/** El enlace del último mail a la tutora cuyo asunto contiene `asunto`. */
async function enlaceDelMail(asunto: string): Promise<string> {
  let enlace = "";
  await expect
    .poll(async () => {
      const r = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${tutora}`)}`);
      const { messages } = (await r.json()) as { messages: { ID: string; Subject: string }[] };
      const mensaje = messages.find((m) => m.Subject.includes(asunto));
      if (!mensaje) return "";
      const { Text } = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${mensaje.ID}`)).json()) as { Text: string };
      enlace = Text.match(/https?:\/\/\S+\/autorizar\/\S+/)?.[0] ?? "";
      return enlace;
    })
    .not.toBe("");
  return enlace;
}

test.describe("Autorización del tutor", () => {
  test.skip(!claveServicio, "Necesita SUPABASE_SERVICE_ROLE_KEY (local).");
  test.beforeAll(limpiar);
  test.afterAll(async () => {
    if (claveServicio) await limpiar();
  });

  test("por email: el tutor autoriza y después revoca, sin cuenta", async ({ page, request }) => {
    const menor = await sesionDelMenor();
    const pedido = await request.post("/api/tutor/pedido", {
      headers: { authorization: `Bearer ${menor.jwt}` },
      data: { gimnasioId: GIMNASIO_NORTE, email: tutora },
    });
    expect(pedido.status()).toBe(200);

    const enlace = await enlaceDelMail("te pide una autorización");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(enlace);
    await expect(main(page).getByRole("heading", { name: "Autorización para Mateo S." })).toBeVisible();
    await expect(main(page).getByRole("button", { name: "Autorizar" })).toBeDisabled();
    await captura(page, "08-autorizar-390");
    await main(page).getByLabel("Tu nombre y apellido").fill("Laura García");
    await main(page).getByRole("checkbox").check();
    await main(page).getByRole("button", { name: "Autorizar" }).click();
    await expect(main(page).getByRole("heading", { name: "Listo, quedó autorizado" })).toBeVisible();
    await captura(page, "09-autorizado-390");

    await page.goto(enlace);
    await expect(main(page).getByRole("heading", { name: "Este enlace ya no sirve" })).toBeVisible();
    await captura(page, "10-enlace-invalido-390");

    await page.goto(await enlaceDelMail("Autorizaste a Mateo"));
    await expect(main(page).getByRole("heading", { name: "Revocar la autorización" })).toBeVisible();
    await captura(page, "11-revocar-390");
    await main(page).getByRole("button", { name: "Revocar autorización" }).click();
    await expect(main(page).getByRole("heading", { name: "Autorización revocada" })).toBeVisible();
  });

  test("en recepción: la admin de su sede registra la firma y la revoca", async ({ page }) => {
    const menor = await sesionDelMenor();
    const { data, error } = await menor.cliente.rpc("pedir_codigo_tutor", { p_gimnasio: GIMNASIO_NORTE });
    if (error) throw error;
    const codigo = (data as { codigo: string }[])[0]?.codigo ?? "";

    await page.goto("/login");
    await page.getByLabel("Email").fill("admin.centro1@ejemplo.test");
    await page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
    await page.getByRole("button", { name: "Ingresar" }).click();
    await expect(page).toHaveURL(new RegExp(`${NORTE}$`));
    await page.goto(`${NORTE}/socios`);

    await main(page).getByRole("button", { name: "Autorizar a un menor" }).click();
    const dialogo = page.getByRole("dialog");
    await dialogo.getByLabel("Código").fill("ZZZZ-ZZZZ");
    await dialogo.getByRole("button", { name: "Buscar" }).click();
    await expect(dialogo.getByText("El código venció, ya se usó o no es de una de tus sedes.")).toBeVisible();
    await captura(page, "12-codigo-1440");
    await dialogo.getByLabel("Código").fill(`${codigo.slice(0, 4)}-${codigo.slice(4)}`);
    await dialogo.getByRole("button", { name: "Buscar" }).click();
    await expect(dialogo.getByText("Mateo Socio Menor")).toBeVisible();
    await dialogo.getByLabel("Nombre y apellido del tutor").fill("Laura García");
    await dialogo.getByRole("checkbox").check();
    await captura(page, "13-firma-1440");
    await dialogo.getByRole("button", { name: "Registrar autorización" }).click();
    await expect(dialogo.getByText("Listo, quedó autorizado.", { exact: false })).toBeVisible();
    await dialogo.getByRole("button", { name: "Listo" }).click();

    await main(page).getByRole("button", { name: "Autorización del tutor de Mateo Socio Menor" }).click();
    await expect(page.getByRole("dialog").getByText("Laura García (madre)")).toBeVisible();
    await expect(page.getByRole("dialog").getByText("En recepción, sede Centro")).toBeVisible();
    await captura(page, "14-detalle-1440");
    await page.getByRole("dialog").getByRole("button", { name: "Revocar a pedido del tutor" }).click();
    await expect(page.getByRole("dialog").getByText("Listo, revocamos la autorización.")).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Listo" }).click();
    await expect(main(page).getByRole("button", { name: "Autorización del tutor de Mateo Socio Menor" })).toHaveCount(0);
  });
});
