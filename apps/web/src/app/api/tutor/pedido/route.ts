import type { Database } from "@app/shared";
import { createClient } from "@supabase/supabase-js";
import { supabaseClave, supabaseUrl } from "@/lib/supabase/config";
import { baseDelTutor } from "@/lib/tutor/base";
import { atenderPedido } from "@/lib/tutor/pedido";

/** C-52: la app manda acá el pedido al tutor, con la sesión del socio en `Authorization`. */
export function POST(peticion: Request) {
  return atenderPedido(peticion, {
    usuarioDe: async (jwt) => {
      const anonimo = createClient<Database>(supabaseUrl, supabaseClave, { auth: { persistSession: false, autoRefreshToken: false } });
      return (await anonimo.auth.getUser(jwt)).data.user?.id ?? null;
    },
    base: baseDelTutor,
  });
}
