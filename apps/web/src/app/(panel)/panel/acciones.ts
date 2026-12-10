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
