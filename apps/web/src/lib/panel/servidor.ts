import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { clienteServidor } from "@/lib/supabase/servidor";
import { cargarContextoDelPanel } from "./contexto";

/**
 * Contexto del panel de una cadena, una sola vez por pedido (design D3, capa 2): lo comparten el
 * layout y las páginas. Siempre dinámico: la sesión no se prerenderiza (cacheComponents).
 */
export const contextoDelPanel = cache(async (slug: string) => {
  await connection();
  return cargarContextoDelPanel(await clienteServidor(), slug);
});
