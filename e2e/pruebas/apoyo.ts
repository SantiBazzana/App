import { expect, type Locator, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, MAILPIT_URL, SUPABASE_URL } from "../entorno.mjs";

/** Datos ficticios del seed (`supabase/seed.sql`). */
export const CONTRASENA = "Desarrollo123!";
export const CADENA_NORTE = "b0000000-0000-4000-8000-000000000001";
export const SEDE_CENTRO = "c0000000-0000-4000-8000-000000000001";

/**
 * React Native Web deja montadas las pantallas anteriores del stack (ocultas). Por eso los
 * localizadores se limitan a lo visible.
 */
export const boton = (page: Page, texto: string | RegExp): Locator =>
  page.locator("[role=button]:visible", { hasText: texto });

export const campo = (page: Page, etiqueta: string): Locator => page.locator(`input:visible[aria-label="${etiqueta}"]`);

/** Escribe un valor y sale del campo: las celdas de la sesión guardan al perder el foco. */
export async function completar(page: Page, etiqueta: string, valor: string): Promise<void> {
  await campo(page, etiqueta).fill(valor);
  await page.keyboard.press("Tab");
}

export async function ingresar(page: Page, email: string): Promise<void> {
  await page.goto("/");
  await boton(page, /^Ingresar$/).first().click();
  await campo(page, "Email").fill(email);
  await campo(page, "Contraseña").fill(CONTRASENA);
  await boton(page, /^Ingresar$/).last().click();
  await expect(page).toHaveURL(/\/(inicio|antes-de-empezar)/);
  // Algunos socios del seed no tienen los consentimientos: la app los pide antes de entrar.
  if (page.url().includes("/antes-de-empezar")) {
    await page.getByRole("checkbox", { name: /Acepto los términos/ }).click();
    await boton(page, "Empezar").click();
  }
  await expect(page).toHaveURL(/\/inicio/);
}

/** Pestaña de la barra inferior. */
export async function pestana(page: Page, nombre: "Inicio" | "Entrenamiento" | "Nutrición" | "Social" | "Perfil"): Promise<void> {
  // Por rol y nombre accesible: «Entrenamiento» se ve como «Entrenar» (C-56).
  await page.getByRole("tab", { name: nombre, exact: true }).click();
}

/** Cliente de Supabase con la sesión de un usuario (para preparar datos y verificar la base). */
export async function clienteComo(email: string): Promise<SupabaseClient> {
  const cliente = createClient(SUPABASE_URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (error) throw new Error(`No se pudo ingresar como ${email}: ${error.message}`);
  return cliente;
}

/** Fecha local de hoy (AAAA-MM-DD) en la zona de las pruebas. */
export function hoyLocal(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
}

interface ResultadoBusqueda {
  messages?: { ID: string }[];
}
interface Mensaje {
  Text?: string;
}

/** Espera el mail de verificación en Mailpit y devuelve el código de 6 dígitos. */
export async function codigoDelMail(email: string): Promise<string> {
  let codigo: string | undefined;
  await expect
    .poll(
      async () => {
        const r = await fetch(`${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
        const busqueda = (await r.json()) as ResultadoBusqueda;
        const id = busqueda.messages?.[0]?.ID;
        if (!id) return undefined;
        const mensaje = (await (await fetch(`${MAILPIT_URL}/api/v1/message/${id}`)).json()) as Mensaje;
        codigo = /\b(\d{6})\b/.exec(mensaje.Text ?? "")?.[1];
        return codigo;
      },
      { message: `mail con código para ${email}`, timeout: 20_000 },
    )
    .toBeTruthy();
  return codigo!;
}
