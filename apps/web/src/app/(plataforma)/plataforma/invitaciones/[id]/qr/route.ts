import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { mensajeDeError } from "@/lib/plataforma/errores";
import { qrPng } from "@/lib/plataforma/qr";
import { leerInvitacion, urlDeInvitacion } from "@/lib/plataforma/servicio";

/** QR de una invitación en PNG para imprimir (design D8). Exige superadmin: 403 si no lo es. */
export async function GET(_: Request, { params }: RouteContext<"/plataforma/invitaciones/[id]/qr">) {
  const { id } = await params;
  const ctx = await contextoDelPedido();
  const r = await leerInvitacion(ctx, id);
  if (!r.ok) {
    return new Response(mensajeDeError(r.error), { status: r.estado, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const png = await qrPng(urlDeInvitacion(ctx.sitioUrl, r.valor.codigo));
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="qr-${r.valor.codigo}.png"`,
      "Cache-Control": "private, no-store",
    },
  });
}
