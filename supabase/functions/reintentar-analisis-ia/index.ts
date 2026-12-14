// C-28 (D8): cola de reintentos del análisis de fotos (RN-IA-09). La llama pg_cron cada minuto
// (`privado.pedir_reintentos_ia`) con la clave de Vault `clave_limpieza`; sin esa clave rechaza.
// Toma los análisis vencidos (reclamándolos, así dos corridas no repiten uno) y hace un intento
// por cada uno. Al terminar uno que pasó por la cola, la base crea la notificación (D9).

import { clienteServicio } from "../_compartido/clientes.ts";
import { json } from "../_compartido/respuestas.ts";
import { configuracionVision, crearProveedor } from "../_compartido/vision/proveedores.ts";
import { type AnalisisIa, procesarAnalisis } from "../_compartido/vision/procesar.ts";

// Cada intento puede tardar hasta 2 × 30 s; pocos por corrida para no pasar el límite de la función.
const POR_CORRIDA = 4;

Deno.serve(async (pedido) => {
  if (pedido.method !== "POST") return json({ error: { codigo: "DATOS_INVALIDOS" } }, 405);

  try {
    const servicio = clienteServicio();
    const { data: valida, error: errorClave } = await servicio.rpc("clave_limpieza_valida", {
      p_clave: pedido.headers.get("x-clave-limpieza") ?? "",
    });
    if (errorClave) throw errorClave;
    if (valida !== true) return json({ error: { codigo: "SIN_SESION" } }, 401);

    const config = configuracionVision((nombre) => Deno.env.get(nombre));
    if (!config) return json({ error: { codigo: "IA_NO_CONFIGURADA" } }, 503);
    const proveedor = crearProveedor(config);

    const { data, error } = await servicio.rpc("reclamar_analisis_ia_pendientes", { p_limite: POR_CORRIDA });
    if (error) throw error;
    const pendientes = (data ?? []) as AnalisisIa[];

    const resultados = await Promise.allSettled(pendientes.map((a) => procesarAnalisis(servicio, a, proveedor)));
    let fallidos = 0;
    for (const r of resultados) {
      if (r.status === "rejected") {
        fallidos += 1;
        // El reclamo vence a los 5 minutos y la cola lo vuelve a tomar.
        console.error("reintentar-analisis-ia", r.reason);
      }
    }
    return json({ ok: true, procesados: pendientes.length - fallidos, fallidos });
  } catch (causa) {
    console.error("reintentar-analisis-ia", causa);
    return json({ error: { codigo: "ERROR_INTERNO" } }, 500);
  }
});
