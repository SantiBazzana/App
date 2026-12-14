import { pedidoTutorSchema } from "@app/shared";
import { pedirPorEmail, type BaseDelTutor } from "./servicio";

/** `POST /api/tutor/pedido` (design D1): el socio menor pide la autorización desde la app. */

export interface DependenciasDelPedido {
  /** El usuario de un token de sesión, o `null` si no vale. */
  usuarioDe(jwt: string): Promise<string | null>;
  /** Cliente de servidor y mails; `null` si falta la clave de servicio. */
  base(): BaseDelTutor | null;
}

const responder = (estado: number, cuerpo: Record<string, string>) =>
  Response.json(cuerpo, { status: estado, headers: { "cache-control": "no-store" } });

export async function atenderPedido(peticion: Request, deps: DependenciasDelPedido): Promise<Response> {
  const jwt = peticion.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  const usuarioId = jwt ? await deps.usuarioDe(jwt) : null;
  if (!usuarioId) return responder(401, { error: "SIN_SESION" });

  const cuerpo: unknown = await peticion.json().catch(() => null);
  const datos = pedidoTutorSchema.safeParse(cuerpo);
  if (!datos.success) {
    return responder(400, { error: datos.error.issues[0]?.path[0] === "email" ? "EMAIL_INVALIDO" : "DATOS_INVALIDOS" });
  }
  const base = deps.base();
  if (!base) return responder(500, { error: "SERVICIO_SIN_CONFIGURAR" });

  const r = await pedirPorEmail(base, { usuarioId, ...datos.data });
  if (!r.ok) {
    // Sin el email ni el detalle del proveedor: solo el código.
    if (r.estado === 500) console.error(`[tutor] ${r.error}`);
    return responder(r.estado, { error: r.error });
  }
  return responder(200, { venceEn: r.valor.venceEn });
}
