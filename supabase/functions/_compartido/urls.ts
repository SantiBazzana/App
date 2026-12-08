// C-25: los enlaces firmados salen con el origen de SUPABASE_URL. En la pila local esa URL es la
// interna de Docker (http://kong:8000), que el teléfono no alcanza; ahí se usa el origen con el que
// llegó el pedido (los encabezados X-Forwarded-* del gateway). En la nube SUPABASE_URL ya es pública.

import { variable } from "./clientes.ts";

export function origenPublico(pedido: Request): string | null {
  const interna = new URL(variable("SUPABASE_URL"));
  if (interna.hostname !== "kong") return null;
  const host = pedido.headers.get("x-forwarded-host");
  if (!host) return null;
  const protocolo = pedido.headers.get("x-forwarded-proto") ?? "http";
  const puerto = pedido.headers.get("x-forwarded-port");
  const conPuerto = host.includes(":") || !puerto ? host : `${host}:${puerto}`;
  return `${protocolo}://${conPuerto}`;
}

export function aOrigenPublico(url: string, origen: string | null): string {
  if (!origen) return url;
  const original = new URL(url);
  return `${origen}${original.pathname}${original.search}`;
}
