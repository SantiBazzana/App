import { pedidoInvitacionSchema } from "@app/shared";
import { z } from "zod";
import { invitar, reenviar, type BaseDelProfesional } from "./invitar";

/** `POST /api/profesional/invitar` (C-33): la app del socio invita o reenvía; la sesión viaja en `Authorization`. */

export interface DependenciasDeInvitar {
  /** Hay sesión vigente para ese token. */
  hayUsuario(jwt: string): Promise<boolean>;
  base(): BaseDelProfesional | null;
}

const cuerpoSchema = z.discriminatedUnion("accion", [
  z.looseObject({ accion: z.literal("invitar"), gimnasioId: z.guid() }),
  z.object({ accion: z.literal("reenviar"), invitacionId: z.guid() }),
]);

const responder = (estado: number, cuerpo: Record<string, unknown>) =>
  Response.json(cuerpo, { status: estado, headers: { "cache-control": "no-store" } });

export async function atenderInvitacion(
  peticion: Request,
  deps: DependenciasDeInvitar,
): Promise<Response> {
  const jwt = peticion.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!jwt || !(await deps.hayUsuario(jwt))) return responder(401, { error: "SIN_SESION" });

  const cuerpo = cuerpoSchema.safeParse(await peticion.json().catch(() => null));
  if (!cuerpo.success) return responder(400, { error: "DATOS_INVALIDOS" });
  const base = deps.base();
  if (!base) return responder(500, { error: "SERVICIO_SIN_CONFIGURAR" });

  let r;
  if (cuerpo.data.accion === "reenviar") {
    r = await reenviar(base, jwt, cuerpo.data.invitacionId);
  } else {
    const forma = pedidoInvitacionSchema("9999-12-31", false).safeParse(cuerpo.data);
    if (!forma.success) {
      return responder(400, {
        error: forma.error.issues[0]?.path[0] === "email" ? "EMAIL_INVALIDO" : "DATOS_INVALIDOS",
      });
    }
    r = await invitar(base, jwt, { gimnasioId: cuerpo.data.gimnasioId, ...forma.data });
  }
  if (!r.ok) {
    if (r.estado === 500) console.error(`[profesional] ${r.error}`);
    return responder(r.estado, { error: r.error });
  }
  return responder(200, { ...r.valor });
}
