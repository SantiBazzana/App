// Rutas públicas del panel web (knowledge-base/03 §Rutas públicas, spec acceso-a-la-cuenta).
const PUBLICAS_EXACTAS = new Set([
  "/login",
  "/recuperar-clave",
  "/privacidad",
  "/terminos",
  "/api/tutor/pedido",
  "/api/profesional/invitar",
  "/profesional/ingreso",
]);
// `/api/profesional/invitar`: la ruta valida la sesión ella (C-33).
// `/m/<código>`: el QR de una máquina (C-38, design D4).
// `/autorizar/…`: el tutor de un menor, sin cuenta (C-52). La ruta de la API valida la sesión ella.
// `/profesional/invitacion/<token>`: la landing la ve quien no tiene sesión; ella manda a ingresar (C-33).
const PUBLICAS_CON_PARAMETRO = [
  "/invitacion/",
  "/compartido/",
  "/m/",
  "/autorizar/",
  "/profesional/invitacion/",
];

export const DESTINO_POR_DEFECTO = "/panel";

export function esRutaPublica(ruta: string): boolean {
  return (
    PUBLICAS_EXACTAS.has(ruta) ||
    PUBLICAS_CON_PARAMETRO.some(
      (prefijo) => ruta.startsWith(prefijo) && ruta.length > prefijo.length,
    )
  );
}

/** Panel de plataforma (C-08): solo superadmins; el proxy responde 403 al resto. */
export function esRutaDePlataforma(ruta: string): boolean {
  return ruta === "/plataforma" || ruta.startsWith("/plataforma/");
}

/**
 * Si el pedido abre la página (para recordar la cadena, design D5). No la abren:
 * - un prefetch (del router de Next o del navegador): el selector de cadenas precarga todos sus enlaces;
 * - una server action (POST): Next 16 cuenta las cookies que pone el proxy como cambiadas por la
 *   action y refresca la página entera, lo que cierra los diálogos que muestran el resultado.
 */
export function abreLaPagina(metodo: string, encabezados: Headers): boolean {
  if (metodo !== "GET" || encabezados.has("next-router-prefetch")) return false;
  const proposito = encabezados.get("sec-purpose") ?? encabezados.get("purpose") ?? "";
  return !proposito.includes("prefetch");
}

/** Panel de una cadena (C-35): `/panel/<slug>/…` → el slug; `/panel` (la entrada) → null. */
export function slugDePanel(ruta: string): string | null {
  const [, raiz, slug] = ruta.split("/");
  return raiz === "panel" && slug ? slug : null;
}

/** `/login`, recordando a dónde volver después de ingresar. */
export function urlDeLogin(ruta: string, busqueda: string): string {
  if (ruta === "/") return "/login";
  return `/login?siguiente=${encodeURIComponent(ruta + busqueda)}`;
}

/**
 * A dónde ir después de ingresar: solo rutas internas y protegidas.
 * Evita redirecciones abiertas a otros sitios (`//sitio`, `https://…`, `/\sitio`).
 */
export function destinoSeguro(siguiente: string | null | undefined): string {
  if (
    !siguiente ||
    !siguiente.startsWith("/") ||
    siguiente.startsWith("//") ||
    siguiente.includes("\\")
  ) {
    return DESTINO_POR_DEFECTO;
  }
  const ruta = siguiente.split("?")[0] ?? "";
  return esRutaPublica(ruta) ? DESTINO_POR_DEFECTO : siguiente;
}

/** Web del profesional invitado (C-33): entra con un código por email y no tiene contraseña. */
export function esRutaDeProfesional(ruta: string): boolean {
  return ruta === "/profesional" || ruta.startsWith("/profesional/");
}

/** El ingreso del profesional (no el de `/login`, que pide contraseña), recordando a dónde volver. */
export function urlDeIngresoProfesional(ruta: string, busqueda: string): string {
  if (ruta === "/profesional") return "/profesional/ingreso";
  return `/profesional/ingreso?siguiente=${encodeURIComponent(ruta + busqueda)}`;
}

/** A dónde ir después de ingresar con el código: solo rutas protegidas del profesional (sin redirección abierta). */
export function destinoDeProfesional(siguiente: string | null | undefined): string {
  const inicio = "/profesional";
  if (
    !siguiente ||
    !siguiente.startsWith(inicio) ||
    siguiente.startsWith("//") ||
    siguiente.includes("\\")
  )
    return inicio;
  if (
    siguiente.length > inicio.length &&
    !siguiente.startsWith(inicio + "/") &&
    !siguiente.startsWith(inicio + "?")
  )
    return inicio;
  const ruta = siguiente.split("?")[0] ?? "";
  return ruta === "/profesional/ingreso" ? inicio : siguiente;
}
