// C-54 (D4): un paso del borrado definitivo de una cadena. El panel la llama hasta que la etapa es
// `terminado`; si se corta, la llamada siguiente sigue donde quedó. La service role solo existe
// acá (regla dura 2) y borra los archivos y las cuentas; las filas las borra la base.

import { avanceBorradoSchema } from "../../../packages/shared/src/plataforma/baja-cadena.ts";
import { clienteServicio, usuarioDelPedido, type ClienteServicio } from "../_compartido/clientes.ts";
import { clienteUsuario, codigoDeBase, errorPlataforma, gimnasioDelPedido } from "../_compartido/cadenas.ts";
import { json, opciones } from "../_compartido/respuestas.ts";

const ARCHIVOS_POR_PASO = 500;
const PERSONAS_POR_PASO = 25;
const CUENTAS_POR_PASO = 25;

async function borrarArchivos(servicio: ClienteServicio, gimnasioId: string): Promise<void> {
  const { data, error } = await servicio.rpc("borrado_archivos", { p_gimnasio: gimnasioId, p_limite: ARCHIVOS_POR_PASO });
  if (error) throw error;
  const porBucket = new Map<string, string[]>();
  for (const { bucket, ruta } of data ?? []) porBucket.set(bucket, [...(porBucket.get(bucket) ?? []), ruta]);
  for (const [bucket, rutas] of porBucket) {
    const { error: errorBorrado } = await servicio.storage.from(bucket).remove(rutas);
    if (errorBorrado) throw errorBorrado;
  }
}

async function borrarCuentas(servicio: ClienteServicio, gimnasioId: string): Promise<void> {
  const { data, error } = await servicio.rpc("borrado_cuentas", { p_gimnasio: gimnasioId, p_limite: CUENTAS_POR_PASO });
  if (error) throw error;
  for (const usuarioId of data ?? []) {
    const { error: errorAuth } = await servicio.auth.admin.deleteUser(usuarioId);
    if (errorAuth) throw errorAuth;
  }
}

Deno.serve(async (pedido) => {
  if (pedido.method === "OPTIONS") return opciones();
  if (pedido.method !== "POST") return errorPlataforma("DATOS_INVALIDOS", 405);

  try {
    const servicio = clienteServicio();
    if (!(await usuarioDelPedido(pedido, servicio))) return errorPlataforma("SIN_SESION", 401);
    const gimnasioId = await gimnasioDelPedido(pedido);
    if (!gimnasioId) return errorPlataforma("DATOS_INVALIDOS", 400);

    // Con la sesión de quien llama: solo la superadministradora ve el avance.
    const { data: actual, error } = await clienteUsuario(pedido).rpc("admin_plataforma_avance_borrado", {
      p_gimnasio: gimnasioId,
    });
    if (error) {
      const codigo = codigoDeBase(error.message);
      if (codigo) return errorPlataforma(codigo.codigo, codigo.estado);
      throw error;
    }
    if (actual === null) return errorPlataforma("BORRADO_NO_INICIADO", 409);
    const { etapa } = avanceBorradoSchema.parse(actual);
    if (etapa === "terminado") return json(actual);

    try {
      if (etapa === "archivos") await borrarArchivos(servicio, gimnasioId);
      if (etapa === "cuentas") await borrarCuentas(servicio, gimnasioId);
      const { data: avance, error: errorPaso } = await servicio.rpc("borrado_avanzar", {
        p_gimnasio: gimnasioId,
        p_limite: PERSONAS_POR_PASO,
      });
      if (errorPaso) throw errorPaso;
      return json(avance);
    } catch (causa) {
      // Queda anotado para que el panel lo muestre al volver. Sin datos de personas.
      await servicio.rpc("borrado_anotar_error", { p_gimnasio: gimnasioId, p_error: `No se pudo terminar la etapa ${etapa}.` });
      throw causa;
    }
  } catch (causa) {
    console.error("borrar-cadena", causa);
    return errorPlataforma("ERROR_INTERNO", 500);
  }
});
