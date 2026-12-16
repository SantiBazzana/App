// C-54 (D6): arma el ZIP con lo que es del gimnasio y devuelve un enlace de 24 horas. Solo la
// superadministradora: los datos se piden con SU sesión (la base controla el rol y registra la
// acción); la service role solo sube el archivo a Storage.

import {
  archivosDeExportacion,
  armarZip,
  datosDeCadenaSchema,
} from "../../../packages/shared/src/plataforma/exportacion-cadena.ts";
import { clienteServicio, usuarioDelPedido } from "../_compartido/clientes.ts";
import { aOrigenPublico, origenPublico } from "../_compartido/urls.ts";
import { clienteUsuario, codigoDeBase, errorPlataforma, gimnasioDelPedido } from "../_compartido/cadenas.ts";
import { json, opciones } from "../_compartido/respuestas.ts";

const BUCKET = "exportaciones";
const VIGENCIA_SEGUNDOS = 24 * 60 * 60;

Deno.serve(async (pedido) => {
  if (pedido.method === "OPTIONS") return opciones();
  if (pedido.method !== "POST") return errorPlataforma("DATOS_INVALIDOS", 405);

  try {
    const servicio = clienteServicio();
    if (!(await usuarioDelPedido(pedido, servicio))) return errorPlataforma("SIN_SESION", 401);
    const gimnasioId = await gimnasioDelPedido(pedido);
    if (!gimnasioId) return errorPlataforma("DATOS_INVALIDOS", 400);

    const { data, error } = await clienteUsuario(pedido).rpc("admin_plataforma_datos_cadena", { p_gimnasio: gimnasioId });
    if (error) {
      const codigo = codigoDeBase(error.message);
      if (codigo) return errorPlataforma(codigo.codigo, codigo.estado);
      throw error;
    }
    const datos = datosDeCadenaSchema.parse(data);
    const zip = armarZip(archivosDeExportacion(datos));

    const ahora = new Date();
    const nombreArchivo = `${datos.slug}-${ahora.toISOString().slice(0, 10)}.zip`;
    const ruta = `cadenas/${gimnasioId}/${ahora.toISOString().replace(/[:.]/g, "-")}.zip`;
    const { error: errorSubida } = await servicio.storage
      .from(BUCKET)
      .upload(ruta, new Blob([zip], { type: "application/zip" }), { contentType: "application/zip" });
    if (errorSubida) throw errorSubida;
    const { data: firmado, error: errorFirma } = await servicio.storage
      .from(BUCKET)
      .createSignedUrl(ruta, VIGENCIA_SEGUNDOS, { download: nombreArchivo });
    if (errorFirma) throw errorFirma;

    const cantidades = Object.fromEntries(Object.entries(datos).flatMap(([tema, v]) => (Array.isArray(v) ? [[tema, v.length]] : [])));
    return json({ url: aOrigenPublico(firmado.signedUrl, origenPublico(pedido)), nombreArchivo, cantidades });
  } catch (causa) {
    console.error("exportar-cadena", causa);
    return errorPlataforma("ERROR_INTERNO", 500);
  }
});
