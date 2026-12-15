import { expect, test } from "@playwright/test";
import { boton, CADENA_NORTE, campo, clienteComo, completar, ingresar, pestana } from "./apoyo";

/**
 * C-46 (spec social-en-la-app): activar Social, seguir, compartir un entrenamiento, verlo desde otra
 * cuenta y bloquear, contra la Supabase local. La segunda persona actúa por la API.
 */

const EMAIL = "socio.norte@ejemplo.test";
const OTRO = "socio.dos.cadenas@ejemplo.test";

/** Deja a las dos cuentas sin Social (retirar el consentimiento borra todo). */
async function limpiar(): Promise<void> {
  for (const email of [EMAIL, OTRO]) {
    const cliente = await clienteComo(email);
    await cliente.rpc("retirar_consentimiento", { p_gimnasio: CADENA_NORTE, p_tipo: "perfil_social" });
  }
}

test.beforeEach(limpiar);
test.afterEach(limpiar);

test("activar, seguir, compartir, verlo y bloquear", async ({ page }) => {
  const otro = await clienteComo(OTRO);
  const alta = await otro.rpc("activar_perfil_social", { p_gimnasio: CADENA_NORTE, p_alias: "Toro.83", p_version: "2026-12-provisorio-1" });
  expect(alta.error).toBeNull();

  await ingresar(page, EMAIL);
  await pestana(page, "Perfil");
  await page.getByText("Seguí a otros socios y compartí tus avances").click();
  await boton(page, "Activar Social").click();
  await expect(page.getByText(/No puede ser ofensivo/)).toBeVisible();
  await campo(page, "Tu alias").fill("Sofi.e2e");
  await page.locator("[role=checkbox]:visible").click();
  await boton(page, /^Activar$/).click();
  await expect(boton(page, "0 seguidores")).toBeVisible();

  await boton(page, /Buscar$/).first().click();
  await campo(page, "Alias").fill("tor");
  await boton(page, /^Seguir$/).click();
  await expect(page.getByText("Siguiendo", { exact: true }).locator("visible=true")).toBeVisible();
  // El buscador vuelve al feed.
  await page.getByRole("button", { name: "Volver" }).locator("visible=true").click();
  await expect(boton(page, "1 siguiendo")).toBeVisible();

  // Toro.83 sigue a Sofi.e2e por la API.
  const busqueda = await otro.rpc("buscar_perfiles_sociales", { p_gimnasio: CADENA_NORTE, p_texto: "sofi" });
  const sofi = (busqueda.data as { id: string }[])[0]!;
  expect((await otro.rpc("seguir_social", { p_gimnasio: CADENA_NORTE, p_perfil: sofi.id })).error).toBeNull();

  // Un entrenamiento de una serie, y compartirlo desde el resumen.
  await page.goto("/entrenamiento");
  await boton(page, "Empezar entrenamiento vacío").click();
  await boton(page, "+ Agregar ejercicio").click();
  await campo(page, "Buscar ejercicio").fill("press de banca");
  await page.getByRole("checkbox", { name: /^Press de banca,/ }).click();
  await boton(page, /^Agregar/).last().click();
  await completar(page, "kg de la serie 1", "60");
  await completar(page, "Reps de la serie 1", "8");
  await page.getByRole("checkbox", { name: "Marcar la serie 1" }).click();
  await boton(page, "Terminar").first().click();
  await boton(page, "Terminar").last().click();
  await expect(page).toHaveURL(/\/sesion\/resumen/);
  await boton(page, "Compartir").click();
  await expect(page.getByText("No se comparten notas, fotos, ejercicios ni la sede.")).toBeVisible({ timeout: 30_000 });
  await boton(page, "Publicar").click();
  await expect(page.getByText("No se comparten notas, fotos, ejercicios ni la sede.")).toBeHidden();

  const feed = async () => ((await otro.rpc("feed_social", { p_gimnasio: CADENA_NORTE })).data as { alias: string; tipo: string }[]) ?? [];
  await expect.poll(feed).toEqual([expect.objectContaining({ alias: "Sofi.e2e", tipo: "entrenamiento" })]);

  // Bloquear desde el perfil: el otro deja de ver la publicación y de encontrar el alias.
  await page.goto("/social/buscar");
  await campo(page, "Alias").fill("tor");
  await page.getByText("Toro.83", { exact: true }).locator("visible=true").click();
  await boton(page, /^Bloquear$/).click();
  await boton(page, /^Bloquear$/).last().click();
  await expect.poll(feed).toEqual([]);
  const despues = await otro.rpc("buscar_perfiles_sociales", { p_gimnasio: CADENA_NORTE, p_texto: "sofi" });
  expect(despues.data).toEqual([]);
});
