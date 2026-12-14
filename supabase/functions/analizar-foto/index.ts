// C-28 (D1, D3): analiza una foto de comida con el modelo de visión configurado (RN-IA-01..09).
// El socio pide `{ foto_id }` con su sesión; la función valida, reserva el lugar en la cuota diaria
// (C-27) y hace el primer intento con el socio esperando:
//   200 { analisis_id, estado: "ok", resultado }     propuesta lista (o foto sin comida)
//   202 { analisis_id, estado: "reintentando" | "pendiente" }  quedó en la cola; avisa por push
//   422 { analisis_id, error: { codigo } }            IMAGEN_INVALIDA, JSON_INVALIDO, PROVEEDOR_RECHAZO...
//   401 SIN_SESION, 400 DATOS_INVALIDOS, 403 FOTO_AJENA | CADENA_INACTIVA | IA_DESHABILITADA |
//   SIN_CONSENTIMIENTO, 429 CUOTA_AGOTADA, 503 IA_NO_CONFIGURADA
// Nunca devuelve ni guarda la foto fuera del bucket privado; la clave del proveedor es del servidor.

import { z } from "zod";
import { clienteServicio, usuarioDelPedido } from "../_compartido/clientes.ts";
import { json, leerJson, opciones } from "../_compartido/respuestas.ts";
import { configuracionVision, crearProveedor } from "../_compartido/vision/proveedores.ts";
import {
  type AnalisisIa,
  RECHAZOS_RESERVA,
  codigoDeRechazo,
  procesarAnalisis,
} from "../_compartido/vision/procesar.ts";

const pedidoSchema = z.object({ foto_id: z.uuid() });

function responder(analisis: AnalisisIa): Response {
  if (analisis.estado === "ok") {
    return json({ analisis_id: analisis.id, estado: "ok", resultado: analisis.respuesta_json });
  }
  if (analisis.estado === "error") {
    return json({ analisis_id: analisis.id, error: { codigo: analisis.error_codigo ?? "ERROR_INTERNO" } }, 422);
  }
  return json({ analisis_id: analisis.id, estado: analisis.estado }, 202);
}

Deno.serve(async (pedido) => {
  if (pedido.method === "OPTIONS") return opciones();
  if (pedido.method !== "POST") return json({ error: { codigo: "DATOS_INVALIDOS" } }, 405);

  try {
    // Sin proveedor configurado no se reserva cuota: la app ofrece la carga manual.
    const config = configuracionVision((nombre) => Deno.env.get(nombre));
    if (!config) return json({ error: { codigo: "IA_NO_CONFIGURADA" } }, 503);

    const servicio = clienteServicio();
    const usuario = await usuarioDelPedido(pedido, servicio);
    if (!usuario) return json({ error: { codigo: "SIN_SESION" } }, 401);

    const cuerpo = pedidoSchema.safeParse(await leerJson(pedido));
    if (!cuerpo.success) return json({ error: { codigo: "DATOS_INVALIDOS" } }, 400);

    const { data: reservado, error: errorReserva } = await servicio.rpc("reservar_analisis_ia", {
      p_usuario: usuario.id,
      p_foto: cuerpo.data.foto_id,
    });
    const rechazo = codigoDeRechazo(errorReserva);
    if (rechazo) return json({ error: { codigo: rechazo } }, RECHAZOS_RESERVA[rechazo]);
    if (errorReserva) throw errorReserva;
    const analisis = reservado as AnalisisIa;

    // Ya terminado, en la cola o tomado por otro pedido: no se repite el intento.
    if (analisis.estado !== "pendiente") return responder(analisis);
    const { data: reclamado, error: errorReclamo } = await servicio.rpc("reclamar_analisis_ia", {
      p_analisis: analisis.id,
    });
    if (errorReclamo) throw errorReclamo;
    if (reclamado !== true) return responder(analisis);

    return responder(await procesarAnalisis(servicio, analisis, crearProveedor(config)));
  } catch (causa) {
    console.error("analizar-foto", causa);
    return json({ error: { codigo: "ERROR_INTERNO" } }, 500);
  }
});
