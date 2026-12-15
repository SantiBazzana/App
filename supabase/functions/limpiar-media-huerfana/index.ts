// C-26 (D3) y C-27 (D7): borra del bucket `ejercicios-media` las fotos que ningún ejercicio no borrado usa y que
// se subieron hace más de 24 horas (C-11 D6), y de `fotos-comida` las fotos sin confirmar (24 horas desde que
// se crearon) o de comidas borradas (24 horas desde el borrado). La llama pg_cron una vez por día con la clave
// de Vault `clave_limpieza` en el encabezado; sin esa clave rechaza la llamada.

import { clienteServicio } from "../_compartido/clientes.ts";
import { json } from "../_compartido/respuestas.ts";

// La API de Storage borra hasta 1000 rutas por pedido; 100 deja margen y acota cada tanda.
const LOTE = 100;
const MAX_TANDAS = 50;

Deno.serve(async (pedido) => {
  if (pedido.method !== "POST") return json({ error: { codigo: "DATOS_INVALIDOS" } }, 405);

  try {
    const servicio = clienteServicio();
    const { data: valida, error: errorClave } = await servicio.rpc("clave_limpieza_valida", {
      p_clave: pedido.headers.get("x-clave-limpieza") ?? "",
    });
    if (errorClave) throw errorClave;
    if (valida !== true) return json({ error: { codigo: "SIN_SESION" } }, 401);

    let borradas = 0;
    for (let tanda = 0; tanda < MAX_TANDAS; tanda += 1) {
      const { data: rutas, error: errorLista } = await servicio.rpc("media_ejercicio_huerfana", { p_limite: LOTE });
      if (errorLista) throw errorLista;
      if (!rutas || rutas.length === 0) break;
      const { error: errorBorrado } = await servicio.storage.from("ejercicios-media").remove(rutas);
      if (errorBorrado) throw errorBorrado;
      borradas += rutas.length;
      if (rutas.length < LOTE) break;
    }
    // C-27: fotos de comida que a las 24 horas no quedaron en ninguna comida (el socio no confirmó),
    // y las de comidas borradas hace más de 24 horas.
    // Primero el archivo y después la fila: si Storage falla, la fila sigue y se reintenta mañana.
    let fotosComidaBorradas = 0;
    for (let tanda = 0; tanda < MAX_TANDAS; tanda += 1) {
      const { data: fotos, error: errorFotos } = await servicio.rpc("fotos_comida_huerfanas", { p_limite: LOTE });
      if (errorFotos) throw errorFotos;
      if (!fotos || fotos.length === 0) break;
      const { error: errorArchivos } = await servicio.storage
        .from("fotos-comida")
        .remove(fotos.map((f) => f.storage_path));
      if (errorArchivos) throw errorArchivos;
      const { error: errorFilas } = await servicio
        .from("foto_comida")
        .delete()
        .in("id", fotos.map((f) => f.id));
      if (errorFilas) throw errorFilas;
      fotosComidaBorradas += fotos.length;
      if (fotos.length < LOTE) break;
    }
    // C-34: fotos de progreso que a las 24 horas siguen sin confirmar. Mismo orden: archivo y después fila.
    let fotosProgresoBorradas = 0;
    for (let tanda = 0; tanda < MAX_TANDAS; tanda += 1) {
      const { data: fotos, error: errorFotos } = await servicio.rpc("fotos_progreso_huerfanas", { p_limite: LOTE });
      if (errorFotos) throw errorFotos;
      if (!fotos || fotos.length === 0) break;
      const { error: errorArchivos } = await servicio.storage
        .from("fotos-progreso")
        .remove(fotos.map((f) => f.storage_path));
      if (errorArchivos) throw errorArchivos;
      const { error: errorFilas } = await servicio
        .from("foto_progreso")
        .delete()
        .in("id", fotos.map((f) => f.id));
      if (errorFilas) throw errorFilas;
      fotosProgresoBorradas += fotos.length;
      if (fotos.length < LOTE) break;
    }
    return json({ ok: true, borradas, fotosComidaBorradas, fotosProgresoBorradas });
  } catch (causa) {
    console.error("limpiar-media-huerfana", causa);
    return json({ error: { codigo: "ERROR_INTERNO" } }, 500);
  }
});
