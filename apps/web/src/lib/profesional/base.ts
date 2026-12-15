import "server-only";
import { configurarEnviador, urlDelSitio } from "@/lib/mails-config";
import { supabaseClave, supabaseUrl } from "@/lib/supabase/config";
import { clienteDeTutor } from "@/lib/supabase/servicio";
import { clienteDeUsuario, type BaseDelProfesional } from "./invitar";

/** La base de las invitaciones a profesionales en el servidor; `null` sin la clave de servicio. */
export function baseDelProfesional(): BaseDelProfesional | null {
  const supabase = clienteDeTutor();
  return supabase
    ? {
        supabase,
        comoUsuario: clienteDeUsuario(supabaseUrl, supabaseClave),
        enviador: () => configurarEnviador(process.env),
        sitioUrl: urlDelSitio(process.env),
      }
    : null;
}
