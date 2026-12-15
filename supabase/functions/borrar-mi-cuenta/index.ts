// C-25 (D3): borra los datos del socio en una cadena y, si era la última, su usuario de Auth.
// Pasos: sesión → pedido con "BORRAR" → reingreso reciente → no es personal → fotos → base → Auth.
// Repetir el pedido completa lo que haya quedado a medias.

import {
  pedidoBorrarCuentaSchema,
  reingresoReciente,
  type RespuestaBorrarCuenta,
} from "../../../packages/shared/src/datos-titular/esquemas.ts";
import { clienteServicio, usuarioDelPedido } from "../_compartido/clientes.ts";
import { error, json, leerJson, opciones } from "../_compartido/respuestas.ts";
import { leerResumen } from "../_compartido/titular.ts";

Deno.serve(async (pedido) => {
  if (pedido.method === "OPTIONS") return opciones();
  if (pedido.method !== "POST") return error("DATOS_INVALIDOS", 405);

  try {
    const servicio = clienteServicio();
    const usuario = await usuarioDelPedido(pedido, servicio);
    if (!usuario) return error("SIN_SESION", 401);

    const cuerpo = pedidoBorrarCuentaSchema.safeParse(await leerJson(pedido));
    if (!cuerpo.success) return error("DATOS_INVALIDOS", 400);
    const { gimnasioId } = cuerpo.data;

    if (!reingresoReciente(usuario.last_sign_in_at, new Date())) return error("REINGRESO_NECESARIO", 403);

    const resumen = await leerResumen(servicio, usuario.id, gimnasioId);
    if (resumen.personal) return error("ROL_DE_PERSONAL", 403);
    // Ya no tiene nada en esta cadena y sigue en otra: no queda nada por hacer.
    if (!resumen.tieneDatos && resumen.otrasCadenas > 0) return error("SIN_MEMBRESIA", 404);

    // Primero las fotos: si Storage falla, la base sigue intacta y el pedido se puede repetir.
    if (resumen.fotos.length > 0) {
      const { error: errorFotos } = await servicio.storage.from("fotos-entreno").remove(resumen.fotos);
      if (errorFotos) throw errorFotos;
    }

    if (resumen.fotosComida.length > 0) {
      const { error: errorFotosComida } = await servicio.storage.from("fotos-comida").remove(resumen.fotosComida);
      if (errorFotosComida) throw errorFotosComida;
    }

    if (resumen.fotosProgreso.length > 0) {
      const { error: errorFotosProgreso } = await servicio.storage.from("fotos-progreso").remove(resumen.fotosProgreso);
      if (errorFotosProgreso) throw errorFotosProgreso;
    }

    const { error: errorBase } = await servicio.rpc("borrar_datos_titular", {
      p_usuario: usuario.id,
      p_gimnasio: gimnasioId,
    });
    if (errorBase) throw errorBase;

    const usuarioBorrado = resumen.otrasCadenas === 0;
    if (usuarioBorrado) {
      const { error: errorAuth } = await servicio.auth.admin.deleteUser(usuario.id);
      if (errorAuth) throw errorAuth;
    }

    const respuesta: RespuestaBorrarCuenta = { ok: true, usuarioBorrado };
    return json(respuesta);
  } catch (causa) {
    console.error("borrar-mi-cuenta", causa);
    return error("ERROR_INTERNO", 500);
  }
});
