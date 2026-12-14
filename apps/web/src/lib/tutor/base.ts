import "server-only";
import { configurarEnviador, urlDelSitio } from "@/lib/mails-config";
import { clienteDeTutor } from "@/lib/supabase/servicio";
import type { BaseDelTutor } from "./servicio";

/** La base del tutor en el servidor; `null` si el entorno no tiene la clave de servicio. */
export function baseDelTutor(): BaseDelTutor | null {
  const supabase = clienteDeTutor();
  return supabase ? { supabase, enviador: () => configurarEnviador(process.env), sitioUrl: urlDelSitio(process.env) } : null;
}
