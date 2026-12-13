// C-43 (D2): única puerta hacia Expo Push. La llama pg_cron cada minuto con la clave de Vault
// `clave_limpieza` en el encabezado; sin esa clave rechaza la llamada. Reclama las notificaciones
// pendientes (la base ya decidió, según las preferencias del socio, a quién mandarle), las manda a
// Expo de a 100, registra el resultado y borra los tokens que Expo da por muertos.

import { clienteServicio } from "../_compartido/clientes.ts";
import { json } from "../_compartido/respuestas.ts";
import { pendientesDeServidor, procesarEnvio } from "../../../packages/shared/src/notificaciones/index.ts";

const POR_RONDA = 500;
const RONDAS_MAX = 10;

Deno.serve(async (pedido) => {
  if (pedido.method !== "POST") return json({ error: { codigo: "DATOS_INVALIDOS" } }, 405);

  try {
    const servicio = clienteServicio();
    const { data: valida, error: errorClave } = await servicio.rpc("clave_limpieza_valida", {
      p_clave: pedido.headers.get("x-clave-limpieza") ?? "",
    });
    if (errorClave) throw errorClave;
    if (valida !== true) return json({ error: { codigo: "SIN_SESION" } }, 401);

    const token = Deno.env.get("EXPO_ACCESS_TOKEN") || undefined;
    const url = Deno.env.get("EXPO_PUSH_URL") || undefined;
    let mensajes = 0;
    let notificaciones = 0;

    for (let ronda = 0; ronda < RONDAS_MAX; ronda += 1) {
      const { data, error } = await servicio.rpc("push_pendientes", { p_limite: POR_RONDA });
      if (error) throw error;
      const pendientes = pendientesDeServidor(data ?? []);
      if (pendientes.length === 0) break;

      const resultados = await procesarEnvio(pendientes, { fetch: (u, init) => fetch(u, init), token, url });
      const { error: errorResultado } = await servicio.rpc("push_registrar_resultado", { p_resultados: resultados });
      if (errorResultado) throw errorResultado;

      mensajes += pendientes.length;
      notificaciones += resultados.length;
      if (resultados.length < POR_RONDA) break;
    }
    return json({ ok: true, mensajes, notificaciones });
  } catch (causa) {
    console.error("enviar-push", causa);
    return json({ error: { codigo: "ERROR_INTERNO" } }, 500);
  }
});
