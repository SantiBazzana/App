import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@app/shared";
import { tieneAccesoAlPanel } from "@/lib/panel/contexto";
import { COOKIE_CADENA, OPCIONES_COOKIE_CADENA } from "@/lib/panel/entrada";
import { abreLaPagina, esRutaDePlataforma, esRutaDeProfesional, esRutaPublica, slugDePanel, urlDeIngresoProfesional, urlDeLogin } from "@/lib/rutas";
import { supabaseClave, supabaseUrl } from "@/lib/supabase/config";

/**
 * Proxy de Next 16 (antes `middleware`), design D8: renueva la sesión de Supabase en cada pedido
 * y manda a `/login?siguiente=…` las rutas que exigen sesión. Sigue el patrón de @supabase/ssr:
 * la respuesta con las cookies se devuelve tal cual para no perder la sesión.
 */
export async function proxy(pedido: NextRequest) {
  let respuesta = NextResponse.next({ request: pedido });

  const supabase = createServerClient<Database>(supabaseUrl, supabaseClave, {
    cookies: {
      getAll: () => pedido.cookies.getAll(),
      setAll: (aEscribir, encabezados) => {
        aEscribir.forEach(({ name, value }) => pedido.cookies.set(name, value));
        respuesta = NextResponse.next({ request: pedido });
        aEscribir.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
        Object.entries(encabezados).forEach(([clave, valor]) => respuesta.headers.set(clave, valor));
      },
    },
  });

  // No poner código entre createServerClient y getUser (recomendación de Supabase).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = pedido.nextUrl;
  if (!user && !esRutaPublica(pathname)) {
    const destino = pedido.nextUrl.clone();
    // C-33: el profesional no tiene contraseña; su ingreso es con un código por email.
    const login = esRutaDeProfesional(pathname) ? urlDeIngresoProfesional(pathname, search) : urlDeLogin(pathname, search);
    destino.pathname = esRutaDeProfesional(pathname) ? "/profesional/ingreso" : "/login";
    destino.search = login.includes("?") ? login.slice(login.indexOf("?")) : "";
    const redireccion = NextResponse.redirect(destino);
    respuesta.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
    return redireccion;
  }

  // C-08 (design D1): el panel de plataforma responde 403 de verdad a quien no es superadmin. La página
  // igual muestra la pantalla 403 con `forbidden()`, pero dentro de Suspense el estado ya salió como 200.
  if (user && esRutaDePlataforma(pathname)) {
    const { data } = await supabase.from("perfil").select("es_superadmin").eq("id", user.id).maybeSingle();
    if (!data?.es_superadmin) return prohibir();
  }

  // C-35 (design D3, capa 1): el panel de una cadena, solo para su staff activo. Una cadena ajena y una
  // inexistente responden igual. El layout de la cadena lo vuelve a verificar y muestra la pantalla 403.
  const slug = slugDePanel(pathname);
  if (user && slug && !(await tieneAccesoAlPanel(supabase, user.id, slug))) return prohibir();

  // Design D5: la cadena abierta queda recordada para la entrada (`/panel`) en la misma respuesta que
  // sirve la página, así ya está guardada cuando la página se ve. Solo llega acá una cadena donde la
  // persona es staff activo, y la entrada la vuelve a validar: la cookie nunca da acceso.
  const recordada = pedido.cookies.get(COOKIE_CADENA)?.value;
  if (user && slug && recordada !== slug && abreLaPagina(pedido.method, pedido.headers)) {
    respuesta.cookies.set(COOKIE_CADENA, slug, OPCIONES_COOKIE_CADENA);
  }

  return respuesta;

  function prohibir() {
    const prohibido = NextResponse.rewrite(pedido.nextUrl, { request: pedido, status: 403 });
    respuesta.cookies.getAll().forEach((c) => prohibido.cookies.set(c));
    return prohibido;
  }
}

export const config = {
  // Todo salvo archivos estáticos e imágenes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
