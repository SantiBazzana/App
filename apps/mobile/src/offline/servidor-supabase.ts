import type { Database, Json } from "@app/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { Servidor } from "./sincronizador";

/** Bucket privado de las fotos del entreno (C-14 D10). */
export const BUCKET_FOTOS_ENTRENO = "fotos-entreno";

/**
 * El servidor real de la capa offline (C-15): las RPC de C-14 y C-15 y el bucket de fotos, con la
 * clave pública y el RLS (regla dura 2). Los errores se lanzan tal cual: los clasifica el sincronizador.
 */
export function crearServidorSupabase(cliente: SupabaseClient<Database>): Servidor {
  return {
    async sincronizar(pedido) {
      const { data, error } = await cliente.rpc("sync_entrenamiento", { p_entrenamiento: pedido as unknown as Json });
      if (error) throw error;
      return data;
    },
    async ultimasSeries(gimnasioId) {
      const { data, error } = await cliente.rpc("ultimas_series_por_ejercicio", { p_gimnasio: gimnasioId });
      if (error) throw error;
      return data;
    },
    async subirFoto(ruta, archivoLocal) {
      const bytes = await (await fetch(archivoLocal)).arrayBuffer();
      const { error } = await cliente.storage.from(BUCKET_FOTOS_ENTRENO).upload(ruta, bytes, { contentType: "image/jpeg" });
      // Un reintento después de una respuesta perdida encuentra el archivo ya subido: eso es éxito.
      if (error && !/already exists|duplicate/i.test(error.message)) throw error;
    },
  };
}

export const servidorSupabase: Servidor = crearServidorSupabase(supabase);
