import type { Database } from "@app/shared";
import { createClient } from "@supabase/supabase-js";
import { baseDelProfesional } from "@/lib/profesional/base";
import { atenderInvitacion } from "@/lib/profesional/pedido";
import { supabaseClave, supabaseUrl } from "@/lib/supabase/config";

export function POST(peticion: Request) {
  return atenderInvitacion(peticion, {
    hayUsuario: async (jwt) => {
      const anonimo = createClient<Database>(supabaseUrl, supabaseClave, { auth: { persistSession: false, autoRefreshToken: false } });
      return Boolean((await anonimo.auth.getUser(jwt)).data.user);
    },
    base: baseDelProfesional,
  });
}
