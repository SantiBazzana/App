// C-25 (D4): borra del bucket `exportaciones` los archivos de más de 24 horas. La llama pg_cron cada
// hora con la clave de Vault `clave_limpieza` en el encabezado; sin esa clave rechaza la llamada.

import { clienteServicio } from "../_compartido/clientes.ts";
import { json } from "../_compartido/respuestas.ts";

const LOTE = 1000;

Deno.serve(async (pedido) => {
  if (pedido.method !== "POST") return json({ error: { codigo: "DATOS_INVALIDOS" } }, 405);

  try {
    const servicio = clienteServicio();
    const { data: valida, error: errorClave } = await servicio.rpc("clave_limpieza_valida", {
      p_clave: pedido.headers.get("x-clave-limpieza") ?? "",
    });
    if (errorClave) throw errorClave;
    if (valida !== true) return json({ error: { codigo: "SIN_SESION" } }, 401);

    let borrados = 0;
    for (;;) {
      const { data: rutas, error: errorLista } = await servicio.rpc("exportaciones_vencidas", { p_limite: LOTE });
      if (errorLista) throw errorLista;
      if (!rutas || rutas.length === 0) break;
      const { error: errorBorrado } = await servicio.storage.from("exportaciones").remove(rutas);
      if (errorBorrado) throw errorBorrado;
      borrados += rutas.length;
      if (rutas.length < LOTE) break;
    }
    return json({ ok: true, borrados });
  } catch (causa) {
    console.error("limpiar-exportaciones", causa);
    return json({ error: { codigo: "ERROR_INTERNO" } }, 500);
  }
});
