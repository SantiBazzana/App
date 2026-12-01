import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { esRutaPublica, urlDeLogin } from "@/lib/rutas";
import { supabaseClave, supabaseUrl } from "@/lib/supabase/config";

/**
 * Proxy de Next 16 (antes `middleware`), design D8: renueva la sesión de Supabase en cada pedido
 * y manda a `/login?siguiente=…` las rutas que exigen sesión. Sigue el patrón de @supabase/ssr:
 * la respuesta con las cookies se devuelve tal cual para no perder la sesión.
 */
export async function proxy(pedido: NextRequest) {
  let respuesta = NextResponse.next({ request: pedido });

  const supabase = createServerClient(supabaseUrl, supabaseClave, {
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
    const login = urlDeLogin(pathname, search);
    destino.pathname = "/login";
    destino.search = login.includes("?") ? login.slice(login.indexOf("?")) : "";
    const redireccion = NextResponse.redirect(destino);
    respuesta.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
    return redireccion;
  }
  return respuesta;
}

export const config = {
  // Todo salvo archivos estáticos e imágenes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
