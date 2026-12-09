import { expect, test } from "@playwright/test";
import { boton, campo, CADENA_NORTE, clienteComo, codigoDelMail, CONTRASENA, pestana, SEDE_CENTRO } from "./apoyo";
import { createClient } from "@supabase/supabase-js";
import { CLAVE_PUBLICA, SUPABASE_URL } from "../entorno.mjs";

// Alta por invitación (superadmin → código → registro → mail → términos), exportación de los datos
// y borrado de la cuenta, con un usuario nuevo en cada corrida para no tocar los usuarios del seed.
test("alta por invitación, exportar mis datos y borrar la cuenta", async ({ page, context }) => {
  const email = `e2e.alta.${Date.now()}@ejemplo.test`;

  // 1. El superadministrador crea una invitación de un uso para la sede Centro de Cadena Norte.
  const superadmin = await clienteComo("superadmin@ejemplo.test");
  const { data: invitacion, error } = await superadmin.rpc("crear_invitacion", {
    p_gimnasio: CADENA_NORTE,
    p_rol: "socio",
    p_sede: SEDE_CENTRO,
    p_usos_max: 1,
    p_vence_en: new Date(Date.now() + 86_400_000).toISOString(),
    p_email: null,
  });
  expect(error).toBeNull();
  const codigo = (invitacion as { codigo: string }[])[0]!.codigo;

  // 2. La persona carga el código y crea su cuenta.
  await page.goto("/");
  await boton(page, "Tengo un código de invitación").click();
  await campo(page, "Código de invitación").fill(codigo);
  await boton(page, "Unirme").click();
  await expect(page).toHaveURL(/\/registro/);
  await campo(page, "Nombre").fill("Prueba");
  await campo(page, "Apellido").fill("Punta");
  await campo(page, "Fecha de nacimiento").fill("15/03/1995");
  await page.locator("[role=radio]:visible, [role=button]:visible", { hasText: "Otro" }).first().click();
  await campo(page, "Email").fill(email);
  await campo(page, "Contraseña").fill(CONTRASENA);
  await boton(page, "Crear cuenta").click();

  // 3. Verifica el mail con el código que llega a Mailpit.
  await expect(page).toHaveURL(/\/verificar/);
  await campo(page, "Código de 6 dígitos").fill(await codigoDelMail(email));
  await boton(page, "Confirmar").click();

  // 4. Acepta los términos y entra a la app de la cadena como socio.
  await expect(page).toHaveURL(/\/antes-de-empezar/);
  await page.getByRole("checkbox", { name: /Acepto los términos/ }).click();
  await boton(page, "Empezar").click();
  await expect(page).toHaveURL(/\/inicio/);
  await expect(page.getByText("Hola, Prueba")).toBeVisible();

  const socio = await clienteComo(email);
  const { data: usuario } = await socio.auth.getUser();
  const usuarioId = usuario.user!.id;
  const { data: membresias } = await socio.from("membresia").select("rol, estado").eq("gimnasio_id", CADENA_NORTE);
  expect(membresias).toEqual([{ rol: "socio", estado: "activa" }]);

  // 5. Antes de borrar, exporta sus datos (es lo que la app le sugiere). Va con el usuario nuevo
  //    porque la exportación admite un pedido cada 5 minutos por persona.
  await pestana(page, "Perfil");
  await boton(page, "Privacidad y consentimientos").click();
  await boton(page, "Exportar mis datos").click();
  await boton(page, "Preparar el archivo").click();
  await expect(page.getByText("Tu archivo está listo")).toBeVisible();
  // "Abrir en el navegador" abre el enlace firmado en otra pestaña (que puede cerrarse sola al
  // descargar): se toma el pedido a ese enlace y se baja el archivo desde la prueba.
  const pedido = context.waitForEvent("request", (r) => r.url().includes("/storage/v1/object/sign/exportaciones/"));
  await boton(page, "Abrir en el navegador").click();
  const respuesta = await fetch((await pedido).url());
  expect(respuesta.ok).toBe(true);
  const datos: unknown = await respuesta.json();
  expect(datos).toEqual(expect.objectContaining({ entrenamientos: expect.anything() }));

  // 6. Borra su cuenta en la cadena.
  await boton(page, "Privacidad").click();
  await boton(page, "Borrar mi cuenta").click();
  await boton(page, "Continuar").click();
  await campo(page, "Contraseña").fill(CONTRASENA);
  await boton(page, "Continuar").click();
  await campo(page, "Confirmación").fill("BORRAR");
  await boton(page, "Borrar mi cuenta").last().click();
  await expect(page.getByText("Tu cuenta se borró")).toBeVisible();

  // 7. Ya no puede entrar y no quedan datos suyos en la cadena.
  const anonimo = createClient(SUPABASE_URL, CLAVE_PUBLICA, { auth: { persistSession: false } });
  const reingreso = await anonimo.auth.signInWithPassword({ email, password: CONTRASENA });
  if (!reingreso.error) {
    // Si la cuenta global sigue (usa otra cadena), no tiene que quedar nada en Cadena Norte.
    const { data: quedan } = await anonimo.from("membresia").select("id").eq("gimnasio_id", CADENA_NORTE);
    expect(quedan).toEqual([]);
  }
  const { data: perfil } = await superadmin.from("perfil_cadena").select("usuario_id").eq("usuario_id", usuarioId);
  expect(perfil).toEqual([]);
});
