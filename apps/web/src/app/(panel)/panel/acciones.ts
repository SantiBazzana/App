"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_CADENA } from "@/lib/panel/entrada";
import { clienteServidor } from "@/lib/supabase/servidor";

/** Cierra la sesión del panel y vuelve al ingreso. */
export async function cerrarSesion() {
  const supabase = await clienteServidor();
  await supabase.auth.signOut();
  (await cookies()).delete(COOKIE_CADENA);
  redirect("/login");
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UN_ANIO = 60 * 60 * 24 * 365;

/**
 * Recuerda la última cadena abierta (design D5). Solo elige a dónde va `/panel` entre las cadenas
 * donde la persona sigue siendo staff: nunca da acceso, por eso no hace falta validarla acá.
 */
export async function recordarCadena(slug: string) {
  if (!SLUG.test(slug)) return;
  (await cookies()).set(COOKIE_CADENA, slug, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: UN_ANIO,
  });
}
