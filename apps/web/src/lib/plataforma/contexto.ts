import "server-only";
import { connection } from "next/server";
import { configurarEnviador, urlDelSitio } from "@/lib/mails-config";
import { clienteServidor } from "@/lib/supabase/servidor";
import { crearCuentaDeJefe } from "@/lib/supabase/servicio";
import type { Contexto } from "./servicio";

/** Contexto de las acciones y páginas de plataforma: sesión del usuario, mails y URL del sitio. */
export async function contextoDelPedido(): Promise<Contexto> {
  // Siempre por pedido: la sesión (y el reloj que usa Supabase) no se prerenderiza (cacheComponents).
  await connection();
  return {
    supabase: await clienteServidor(),
    enviador: () => configurarEnviador(process.env),
    crearUsuario: crearCuentaDeJefe,
    sitioUrl: urlDelSitio(process.env),
  };
}
