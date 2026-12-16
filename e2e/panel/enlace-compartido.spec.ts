import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, SUPABASE_URL } from "../entorno.mjs";

/**
 * C-31: la página pública de un enlace compartido, sin sesión. El enlace lo crea la socia con su propia
 * cuenta (como la app). Con SUPABASE_SERVICE_ROLE_KEY (local) además se suma una foto de plato, para
 * probar la dirección firmada. CAPTURAS=<carpeta> guarda las pantallas para compararlas con el mockup.
 */

const NORTE = "b0000000-0000-4000-8000-000000000001";
const CAPTURAS = process.env.CAPTURAS;
const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10);
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY;

const socia = createClient(SUPABASE_URL, CLAVE_PUBLICA, sinSesion);
let token = "";
let id = "";
let foto: string | null = null;

/** Una foto de plato vinculada a la comida, puesta por el servidor (la app exige además el consentimiento de IA). */
async function sumarFoto(jpg: Buffer, registroId: string, usuarioId: string): Promise<void> {
  const servicio = createClient(SUPABASE_URL, CLAVE_SERVICIO!, sinSesion);
  const fotoId = randomUUID();
  const ruta = `${usuarioId}/${NORTE}/${fotoId}.jpg`;
  const fila = await servicio
    .from("foto_comida")
    .insert({ id: fotoId, usuario_id: usuarioId, gimnasio_id: NORTE, registro_id: registroId, storage_path: ruta });
  if (fila.error) throw new Error(fila.error.message);
  const archivo = await servicio.storage.from("fotos-comida").upload(ruta, jpg, { contentType: "image/jpeg" });
  if (archivo.error) throw new Error(archivo.error.message);
  foto = fotoId;
}

async function rpc<T>(nombre: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await socia.rpc(nombre, args);
  if (error) throw new Error(`${nombre}: ${error.message}`);
  return data as T;
}

test.beforeAll(async ({ browser }) => {
  const sesion = await socia.auth.signInWithPassword({ email: "socio.centro@ejemplo.test", password: "Desarrollo123!" });
  if (sesion.error) throw sesion.error;
  for (const p_tipo of ["compartir_profesional", "registro_nutricional"]) {
    await rpc("otorgar_consentimiento", { p_gimnasio: NORTE, p_tipo, p_version: "2026-12-provisorio-1" });
  }
  await rpc("agregar_a_comida", {
    p_gimnasio: NORTE,
    p_fecha: hace(1),
    p_momento: "almuerzo",
    p_item: { nombre: "Milanesa de prueba", kcal: 430, proteinas: 38, carbohidratos: 18, grasas: 22 },
  });
  if (CLAVE_SERVICIO) {
    const lienzo = await browser.newPage({ viewport: { width: 96, height: 96 } });
    await lienzo.setContent('<body style="margin:0;background:#8a5a2b;width:96px;height:96px"></body>');
    const jpg = await lienzo.screenshot({ type: "jpeg" });
    await lienzo.close();
    const comida = await socia.from("registro_comida").select("id").eq("fecha_local", hace(1)).eq("momento", "almuerzo").is("borrado_en", null).limit(1).single();
    if (comida.error) throw new Error(comida.error.message);
    await sumarFoto(jpg, comida.data.id as string, sesion.data.user.id);
  }
  ({ token, id } = await rpc<{ token: string; id: string }>("crear_enlace_compartido", {
    p_gimnasio: NORTE,
    p_desde: hace(60),
    p_hasta: hace(0),
    p_secciones: ["comidas", "fotos", "peso", "entrenamientos"],
    p_dias: 7,
  }));
});

test.afterAll(async () => {
  await rpc("retirar_consentimiento", { p_gimnasio: NORTE, p_tipo: "compartir_profesional" });
});

test("sin sesión muestra solo lo compartido y deja de abrir al revocarlo", async ({ page }) => {
  const respuesta = await page.goto(`/compartido/${token}`);
  expect(respuesta?.headers()["x-robots-tag"]).toContain("noindex");
  expect(respuesta?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(page.getByRole("heading", { name: /^Registro de / })).toBeVisible();
  await expect(page.getByText(/^Cadena Norte.*· solo lectura$/)).toBeVisible();
  await expect(page.getByRole("cell", { name: "Milanesa de prueba" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Entrenamientos" })).toBeVisible();
  // Sin contar el botón de las herramientas de desarrollo de Next, que no es de la página.
  await expect(page.locator("button:not([data-nextjs-dev-tools-button])")).toHaveCount(0);
  await expect(page.getByText("@ejemplo.test")).toHaveCount(0);

  if (foto) {
    const imagen = page.getByRole("img", { name: "Foto de un plato" });
    await expect(imagen).toHaveAttribute("src", /\/object\/sign\/fotos-comida\/.+token=/);
    await expect.poll(() => imagen.evaluate((i) => (i as unknown as { naturalWidth: number }).naturalWidth)).toBeGreaterThan(0);
  }

  if (CAPTURAS) {
    await page.screenshot({ path: `${CAPTURAS}/web-1440.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${CAPTURAS}/web-390.png`, fullPage: true });
    expect(await page.evaluate("document.documentElement.scrollWidth")).toBeLessThanOrEqual(390);
  }

  await rpc("revocar_enlace_compartido", { p_id: id });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Este enlace no está disponible" })).toBeVisible();
  await expect(page.getByText("Milanesa de prueba")).toHaveCount(0);
  if (CAPTURAS) await page.screenshot({ path: `${CAPTURAS}/web-no-disponible-390.png`, fullPage: true });
});

test("un enlace inexistente responde lo mismo", async ({ page }) => {
  await page.goto(`/compartido/${randomUUID().replaceAll("-", "")}abcdefghijk`);
  await expect(page.getByRole("heading", { name: "Este enlace no está disponible" })).toBeVisible();
});
