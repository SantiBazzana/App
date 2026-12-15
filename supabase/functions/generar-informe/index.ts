// C-32 (D1-D3): arma el informe PDF del socio y lo devuelve en la respuesta. No se guarda nada en
// el servidor. La base revisa permisos, rango y tope (`datos_informe`); acá se baja cada foto y se
// dibuja el PDF.

import {
  armarContenidoInforme,
  CODIGOS_ERROR_INFORME,
  type CodigoErrorInforme,
  datosInformeSchema,
  nombreArchivoInforme,
  pedidoFuncionInformeSchema,
} from "../../../packages/shared/src/compartir/informe.ts";
import { clienteServicio, usuarioDelPedido } from "../_compartido/clientes.ts";
import { encabezadosCors, json, leerJson, opciones } from "../_compartido/respuestas.ts";
import { armarPdf } from "./pdf.ts";

const ESTADOS: Record<CodigoErrorInforme, number> = {
  SIN_SESION: 401,
  DATOS_INVALIDOS: 400,
  NO_ES_MIEMBRO: 403,
  SIN_CONSENTIMIENTO: 403,
  FALTA_FECHA_NACIMIENTO: 409,
  REQUIERE_AUTORIZACION_TUTOR: 403,
  SECCIONES_INVALIDAS: 400,
  RANGO_INVALIDO: 400,
  DEMASIADOS_PEDIDOS: 429,
  SIN_DATOS: 404,
  ERROR_INTERNO: 500,
};

const fallo = (codigo: CodigoErrorInforme) => json({ error: { codigo } }, ESTADOS[codigo]);

Deno.serve(async (pedido) => {
  if (pedido.method === "OPTIONS") return opciones();
  if (pedido.method !== "POST") return json({ error: { codigo: "DATOS_INVALIDOS" } }, 405);

  try {
    const servicio = clienteServicio();
    const usuario = await usuarioDelPedido(pedido, servicio);
    if (!usuario) return fallo("SIN_SESION");

    const cuerpo = pedidoFuncionInformeSchema.safeParse(await leerJson(pedido));
    if (!cuerpo.success) return fallo("DATOS_INVALIDOS");
    const { gimnasioId, desde, hasta, secciones } = cuerpo.data;

    const { data, error } = await servicio.rpc("datos_informe", {
      p_usuario: usuario.id,
      p_gimnasio: gimnasioId,
      p_desde: desde,
      p_hasta: hasta,
      p_secciones: secciones,
    });
    if (error) {
      const codigo = CODIGOS_ERROR_INFORME.find((c) => c === error.message);
      if (codigo) return fallo(codigo);
      throw error;
    }

    const datos = datosInformeSchema.parse(data);
    const contenido = armarContenidoInforme(datos);
    if (contenido.sinDatos) return fallo("SIN_DATOS");

    const pdf = await armarPdf(
      datos,
      contenido,
      async (ruta) => {
        const { data: archivo, error: errorFoto } = await servicio.storage.from("fotos-comida").download(ruta);
        // Una foto que falta no voltea el informe: se arma sin ella.
        if (errorFoto) {
          console.error("generar-informe: foto no disponible", errorFoto.message);
          return null;
        }
        return new Uint8Array(await archivo.arrayBuffer());
      },
      new Date(),
    );

    return new Response(pdf, {
      headers: {
        ...encabezadosCors,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nombreArchivoInforme(desde, hasta)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (causa) {
    console.error("generar-informe", causa);
    return fallo("ERROR_INTERNO");
  }
});
