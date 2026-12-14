import { createHash } from "node:crypto";
import { armarInforme, enlaceLeidoSchema, type Database, type EnlaceAbierto, type Informe, type MarcaDeMail } from "@app/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { marcaDeMail } from "@/lib/invitaciones/nucleo";

/**
 * C-31 (design D4): abre un enlace compartido. `supabase` es el cliente de servidor. La base revisa el
 * enlace y arma la respuesta ya filtrada; acá solo se hashean token y origen, se arma el informe y se
 * firman las fotos que la base devolvió.
 */

/** Cuánto vive la dirección de una foto (design D2). */
const SEGUNDOS_DE_FOTO = 600;

const hashDe = (texto: string) => createHash("sha256").update(texto).digest("hex");

/** La forma de un token nuestro; lo demás no llega a la base. */
const esToken = (token: string) => /^[\w-]{43}$/.test(token);

export type EnlaceParaVer =
  | { estado: "no_disponible" }
  | { estado: "demasiados" }
  | { estado: "ok"; datos: EnlaceAbierto; informe: Informe; marca: MarcaDeMail; fotos: Record<string, string> };

export async function abrirEnlace(supabase: SupabaseClient<Database>, token: string, origen: string): Promise<EnlaceParaVer> {
  if (!esToken(token)) return { estado: "no_disponible" };
  const lectura = await supabase.rpc("leer_enlace_compartido", { p_token_hash: hashDe(token), p_origen_hash: hashDe(origen) });
  if (lectura.error) throw lectura.error;
  const datos = enlaceLeidoSchema.parse(lectura.data);
  if (datos.resultado === "DEMASIADOS_INTENTOS") return { estado: "demasiados" };
  if (datos.resultado === "NO_DISPONIBLE") return { estado: "no_disponible" };

  const informe = armarInforme(datos);
  const rutas = informe.dias.flatMap((d) => d.fotos);
  const fotos: Record<string, string> = {};
  if (rutas.length > 0) {
    const firmadas = await supabase.storage.from("fotos-comida").createSignedUrls(rutas, SEGUNDOS_DE_FOTO);
    // Si la firma falla, la página sale sin fotos antes que no salir.
    for (const f of firmadas.data ?? []) if (f.path && f.signedUrl) fotos[f.path] = f.signedUrl;
  }
  return { estado: "ok", datos, informe, marca: await marcaDeMail(supabase, datos.gimnasioId), fotos };
}
