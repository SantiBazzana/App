import { useQuery } from "@tanstack/react-query";
import { entrenamientosLocales } from "@/offline/progreso-local";
import { CLAVE_OFFLINE, useOffline } from "./offline";

/** Entrenamientos terminados de este teléfono que todavía no llegaron al servidor (spec desafios-en-la-app). */
export function useSinSincronizar(): { inicio: string; estado: string }[] {
  const o = useOffline();
  const q = useQuery({
    queryKey: [CLAVE_OFFLINE, o?.ctx.usuarioId ?? null, o?.ctx.gimnasioId ?? null, "sin-sincronizar"],
    queryFn: async () => {
      const { entrenamientos } = await o!.ctx.base.transaccion((tx) => entrenamientosLocales(tx, o!.ctx));
      return entrenamientos.filter((e) => e.estado === "pendiente").map((e) => ({ inicio: e.inicio, estado: e.estado }));
    },
    networkMode: "always",
    enabled: !!o,
  });
  return q.data ?? [];
}
