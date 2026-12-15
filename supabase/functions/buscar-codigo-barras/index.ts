// C-45 (D4): busca un código de barras en Open Food Facts y, si el producto está completo, lo guarda como
// alimento global. La app ya miró su base (buscar_por_codigo_barras): esta función es el segundo paso.
//   200 { estado: "encontrado", alimento_id, origen: "open_food_facts" }  producto completo, guardado
//   200 { estado: "incompleto", borrador }      Open Food Facts lo tiene sin tabla completa; no se guarda
//   200 { estado: "no_encontrado" } | { estado: "no_disponible" }   (este último no suma métricas)
//   401 SIN_SESION, 400 DATOS_INVALIDOS | CODIGO_INVALIDO, 403 SIN_PERMISO, 429 DEMASIADAS_CONSULTAS
// El tope de 30 consultas cada 10 minutos por socio y los permisos los decide la base
// (registrar_consulta_codigo_barras); el guardado es idempotente por código, así que dos socios que
// escanean a la vez el mismo producto nuevo dejan un solo alimento.

import { mapearProductoOpenFoodFacts } from "../../../packages/shared/src/alimentos/open-food-facts.ts";
import { normalizarCodigoBarras } from "../../../packages/shared/src/alimentos/codigo-barras.ts";
import { pedidoBuscarCodigoSchema } from "../../../packages/shared/src/alimentos/codigo-barras-esquemas.ts";
import { clienteServicio, type ClienteServicio, usuarioDelPedido } from "../_compartido/clientes.ts";
import { configuracionOpenFoodFacts, consultarProducto } from "../_compartido/open-food-facts.ts";
import { json, leerJson, opciones } from "../_compartido/respuestas.ts";

const RECHAZOS: Record<string, { codigo: string; estado: number }> = {
  SIN_PERMISO: { codigo: "SIN_PERMISO", estado: 403 },
  DEMASIADAS_CONSULTAS: { codigo: "DEMASIADAS_CONSULTAS", estado: 429 },
};

/** Las métricas no frenan un escaneo: si falla, se registra y se sigue. */
async function sumarMetrica(servicio: ClienteServicio, resultado: "completo" | "incompleto" | "no_encontrado") {
  const { error } = await servicio.rpc("registrar_metrica_codigo_barras", { p_origen: "open_food_facts", p_resultado: resultado });
  if (error) console.error("buscar-codigo-barras: métrica", error.message);
}

Deno.serve(async (pedido) => {
  if (pedido.method === "OPTIONS") return opciones();
  if (pedido.method !== "POST") return json({ error: { codigo: "DATOS_INVALIDOS" } }, 405);

  try {
    const servicio = clienteServicio();
    const usuario = await usuarioDelPedido(pedido, servicio);
    if (!usuario) return json({ error: { codigo: "SIN_SESION" } }, 401);

    const cuerpo = pedidoBuscarCodigoSchema.safeParse(await leerJson(pedido));
    if (!cuerpo.success) return json({ error: { codigo: "DATOS_INVALIDOS" } }, 400);
    const codigo = normalizarCodigoBarras(cuerpo.data.codigo);
    if (!codigo) return json({ error: { codigo: "CODIGO_INVALIDO" } }, 400);

    const { error: errorTope } = await servicio.rpc("registrar_consulta_codigo_barras", {
      p_usuario: usuario.id,
      p_gimnasio: cuerpo.data.gimnasio_id,
    });
    const rechazo = errorTope ? RECHAZOS[errorTope.message] : undefined;
    if (rechazo) return json({ error: { codigo: rechazo.codigo } }, rechazo.estado);
    if (errorTope) throw errorTope;

    const config = configuracionOpenFoodFacts((nombre) => Deno.env.get(nombre));
    if (!config) return json({ estado: "no_disponible" });
    const consulta = await consultarProducto(codigo, config);
    if (consulta.estado === "no_disponible") return json({ estado: "no_disponible" });
    if (consulta.estado === "no_encontrado") {
      await sumarMetrica(servicio, "no_encontrado");
      return json({ estado: "no_encontrado" });
    }

    const producto = mapearProductoOpenFoodFacts({ ...consulta.producto, code: codigo });
    if (!producto.completo) {
      await sumarMetrica(servicio, "incompleto");
      const { completo: _completo, ...borrador } = producto;
      return json({ estado: "incompleto", borrador: { ...borrador, codigo } });
    }

    const { data: alimentoId, error: errorGuardado } = await servicio.rpc("guardar_alimento_open_food_facts", {
      p_producto: {
        codigo,
        nombre: producto.nombre,
        marca: producto.marca,
        categoria: producto.categoria,
        kcal100g: producto.kcal100g,
        proteinas100g: producto.proteinas100g,
        carbohidratos100g: producto.carbohidratos100g,
        grasas100g: producto.grasas100g,
        fibra100g: producto.fibra100g,
        azucares100g: producto.azucares100g,
        sodioMg100g: producto.sodioMg100g,
        porcion: producto.porcion,
      },
    });
    if (errorGuardado) throw errorGuardado;
    // Nulo: la superadministradora borró este producto a propósito; no se vuelve a crear.
    if (!alimentoId) {
      await sumarMetrica(servicio, "no_encontrado");
      return json({ estado: "no_encontrado" });
    }
    await sumarMetrica(servicio, "completo");
    return json({ estado: "encontrado", alimento_id: alimentoId, origen: "open_food_facts" });
  } catch (causa) {
    console.error("buscar-codigo-barras", causa);
    return json({ error: { codigo: "ERROR_INTERNO" } }, 500);
  }
});
