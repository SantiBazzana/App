import { textos } from "@/i18n/es-AR";

/**
 * Textos de /recuperar-clave. Quien llega desde el mail de alta (`alta=1`) crea su primera contraseña (C-36b).
 * Depende solo del link, nunca de la cuenta: así la pantalla no revela si un email está registrado.
 */
export function textosDeClave(alta: string | null) {
  const t = textos.acceso;
  return alta === "1"
    ? { titulo: t.crearTitulo, bajada: t.crearTexto, campo: t.contrasena, boton: t.crearContrasena, enviando: t.creando }
    : { titulo: t.recuperarTitulo, bajada: t.recuperarTexto, campo: t.contrasenaNueva, boton: t.cambiarContrasena, enviando: t.cambiando };
}
