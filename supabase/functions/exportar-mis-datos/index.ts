// C-25 (D4): arma el archivo con los datos del socio en una cadena, lo guarda en el bucket privado
// `exportaciones` y devuelve un enlace firmado de 15 minutos. Las fotos van con su propio enlace.

import {
  pedidoExportarDatosSchema,
  type RespuestaExportarDatos,
} from "../../../packages/shared/src/datos-titular/esquemas.ts";
import { URL_FIRMADA_FOTO_PROGRESO_SEGUNDOS } from "../../../packages/shared/src/cuerpo/constantes.ts";
import { URL_FIRMADA_FOTO_COMIDA_SEGUNDOS } from "../../../packages/shared/src/fotos-comida/esquemas.ts";
import { clienteServicio, usuarioDelPedido } from "../_compartido/clientes.ts";
import { error, json, leerJson, opciones } from "../_compartido/respuestas.ts";
import { aOrigenPublico, origenPublico } from "../_compartido/urls.ts";

const BUCKET = "exportaciones";
const VENCIMIENTO_SEGUNDOS = 15 * 60;
const MINUTOS_ENTRE_EXPORTACIONES = 5;

interface EntrenamientoExportado {
  foto_path?: string | null;
}

Deno.serve(async (pedido) => {
  if (pedido.method === "OPTIONS") return opciones();
  if (pedido.method !== "POST") return error("DATOS_INVALIDOS", 405);

  try {
    const servicio = clienteServicio();
    const usuario = await usuarioDelPedido(pedido, servicio);
    if (!usuario) return error("SIN_SESION", 401);

    const cuerpo = pedidoExportarDatosSchema.safeParse(await leerJson(pedido));
    if (!cuerpo.success) return error("DATOS_INVALIDOS", 400);
    const { gimnasioId } = cuerpo.data;

    const { count, error: errorMembresia } = await servicio
      .from("membresia")
      .select("id", { count: "exact", head: true })
      .eq("usuario_id", usuario.id)
      .eq("gimnasio_id", gimnasioId);
    if (errorMembresia) throw errorMembresia;
    if (!count) return error("SIN_MEMBRESIA", 404);

    // Una cada 5 minutos: se mira el archivo más reciente de esa persona en esa cadena.
    const carpeta = `${usuario.id}/${gimnasioId}`;
    const { data: previos, error: errorLista } = await servicio.storage
      .from(BUCKET)
      .list(carpeta, { limit: 1, sortBy: { column: "created_at", order: "desc" } });
    if (errorLista) throw errorLista;
    const ultimo = previos?.[0]?.created_at ? Date.parse(previos[0].created_at) : Number.NaN;
    if (!Number.isNaN(ultimo) && Date.now() - ultimo < MINUTOS_ENTRE_EXPORTACIONES * 60_000) {
      return error("DEMASIADOS_PEDIDOS", 429);
    }

    const { data: datos, error: errorDatos } = await servicio.rpc("exportar_datos_titular", {
      p_usuario: usuario.id,
      p_gimnasio: gimnasioId,
    });
    if (errorDatos) throw errorDatos;
    if (typeof datos !== "object" || datos === null || Array.isArray(datos)) {
      throw new Error("La exportación no devolvió un objeto");
    }

    const origen = origenPublico(pedido);
    const entrenamientos = ((datos as Record<string, unknown>).entrenamientos ?? []) as EntrenamientoExportado[];
    const rutas = entrenamientos.map((e) => e.foto_path).filter((ruta): ruta is string => Boolean(ruta));
    let fotos: Array<{ ruta: string; url: string }> = [];
    if (rutas.length > 0) {
      const { data: firmadas, error: errorFotos } = await servicio.storage
        .from("fotos-entreno")
        .createSignedUrls(rutas, VENCIMIENTO_SEGUNDOS);
      if (errorFotos) throw errorFotos;
      fotos = firmadas.flatMap((f) =>
        f.path && f.signedUrl ? [{ ruta: f.path, url: aOrigenPublico(f.signedUrl, origen) }] : [],
      );
    }

    // C-27: las fotos de comida son datos de salud; sus enlaces viven 10 minutos, no 15.
    const filasComida = ((datos as Record<string, unknown>).fotos_comida ?? []) as Array<{ storage_path?: string | null }>;
    const rutasComida = filasComida.map((f) => f.storage_path).filter((ruta): ruta is string => Boolean(ruta));
    let fotosComida: Array<{ ruta: string; url: string }> = [];
    if (rutasComida.length > 0) {
      const { data: firmadasComida, error: errorComida } = await servicio.storage
        .from("fotos-comida")
        .createSignedUrls(rutasComida, URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
      if (errorComida) throw errorComida;
      fotosComida = firmadasComida.flatMap((f) =>
        f.path && f.signedUrl ? [{ ruta: f.path, url: aOrigenPublico(f.signedUrl, origen) }] : [],
      );
    }

    // C-34: las fotos de progreso son de lo más sensible; sus enlaces viven 10 minutos.
    const filasProgreso = ((datos as Record<string, unknown>).fotos_progreso ?? []) as Array<{ storage_path?: string | null }>;
    const rutasProgreso = filasProgreso.map((f) => f.storage_path).filter((ruta): ruta is string => Boolean(ruta));
    let fotosProgreso: Array<{ ruta: string; url: string }> = [];
    if (rutasProgreso.length > 0) {
      const { data: firmadasProgreso, error: errorProgreso } = await servicio.storage
        .from("fotos-progreso")
        .createSignedUrls(rutasProgreso, URL_FIRMADA_FOTO_PROGRESO_SEGUNDOS);
      if (errorProgreso) throw errorProgreso;
      fotosProgreso = firmadasProgreso.flatMap((f) =>
        f.path && f.signedUrl ? [{ ruta: f.path, url: aOrigenPublico(f.signedUrl, origen) }] : [],
      );
    }

    const ahora = new Date();
    const nombreArchivo = `mis-datos-${ahora.toISOString().slice(0, 10)}.json`;
    const ruta = `${carpeta}/${ahora.toISOString().replace(/[:.]/g, "-")}.json`;
    const contenido = JSON.stringify({ ...datos, fotos, fotosComida, fotosProgreso }, null, 2);
    const { error: errorSubida } = await servicio.storage
      .from(BUCKET)
      .upload(ruta, new Blob([contenido], { type: "application/json" }), { contentType: "application/json" });
    if (errorSubida) throw errorSubida;

    const { data: enlace, error: errorEnlace } = await servicio.storage
      .from(BUCKET)
      .createSignedUrl(ruta, VENCIMIENTO_SEGUNDOS, { download: nombreArchivo });
    if (errorEnlace) throw errorEnlace;

    const respuesta: RespuestaExportarDatos = {
      url: aOrigenPublico(enlace.signedUrl, origen),
      venceEn: new Date(ahora.getTime() + VENCIMIENTO_SEGUNDOS * 1000).toISOString(),
      nombreArchivo,
    };
    return json(respuesta);
  } catch (causa) {
    console.error("exportar-mis-datos", causa);
    return error("ERROR_INTERNO", 500);
  }
});
