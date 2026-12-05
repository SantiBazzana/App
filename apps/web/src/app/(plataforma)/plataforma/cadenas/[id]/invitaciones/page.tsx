import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { ROLES_INVITABLES } from "@app/shared";
import Link from "next/link";
import { CabeceraCadena } from "@/componentes/plataforma/Cadena";
import { CopiarEnlace } from "@/componentes/plataforma/CopiarEnlace";
import { BotonEnviar, FormularioAccion } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { conVariables, fechaCorta } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { qrSvg } from "@/lib/plataforma/qr";
import { leerCadena, listarInvitaciones, listarSedes, urlDeInvitacion, type EstadoInvitacion } from "@/lib/plataforma/servicio";
import { crearInvitacionAccion, revocarInvitacionAccion } from "../../../acciones";

const t = textos.plataforma.invitaciones;
const DIAS = [30, 7, 90] as const;
const CLASE: Record<EstadoInvitacion, string> = { vigente: "i-ok", vencida: "i-neutra", revocada: "i-error", agotada: "i-neutra" };

/** Invitaciones y QR (mockup 5). `?inv=` elige la invitación del panel del QR. */
async function PaginaInvitaciones({ params, searchParams }: PageProps<"/plataforma/cadenas/[id]/invitaciones">) {
  const { id } = await params;
  const { inv } = await searchParams;
  const ctx = await contextoDelPedido();
  const [cadena, sedes, invitaciones] = await Promise.all([leerCadena(ctx, id), listarSedes(ctx, id), listarInvitaciones(ctx, id)]).then(
    ([c, s, i]) => [obtener(c), obtener(s), obtener(i)] as const,
  );
  const activas = sedes.filter((s) => s.estado === "activa");
  const elegida = invitaciones.find((i) => i.id === inv) ?? invitaciones.find((i) => i.estado === "vigente") ?? null;
  const url = elegida ? urlDeInvitacion(ctx.sitioUrl, elegida.codigo) : null;
  const svg = url ? await qrSvg(url) : null;
  const c = t.columnas;

  return (
    <>
      <CabeceraCadena cadena={cadena} />
      <div className="caja">
        {activas.length === 0 ? (
          <p className="sm muted">{t.sinSedes}</p>
        ) : (
          <FormularioAccion accion={crearInvitacionAccion} ocultos={{ gimnasioId: id }} className="form form-4">
            <div className="campo-p">
              <label htmlFor="i-rol">{t.rol}</label>
              <select className="control" id="i-rol" name="rol" defaultValue="socio">
                {ROLES_INVITABLES.map((r) => (
                  <option key={r} value={r}>
                    {t.roles[r]}
                  </option>
                ))}
              </select>
            </div>
            <div className="campo-p">
              <label htmlFor="i-sede">{t.sede}</label>
              <select className="control" id="i-sede" name="sedeId">
                {activas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="campo-p">
              <label htmlFor="i-usos">{t.usos}</label>
              <input className="control num" id="i-usos" name="usos" defaultValue="100" inputMode="numeric" />
            </div>
            <div className="campo-p">
              <label htmlFor="i-vence">{t.vence}</label>
              <select className="control" id="i-vence" name="dias" defaultValue="30">
                {DIAS.map((d) => (
                  <option key={d} value={d}>
                    {conVariables(t.dias, { n: d })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <BotonEnviar enviando={textos.plataforma.guardando}>{t.crear}</BotonEnviar>
            </div>
          </FormularioAccion>
        )}
      </div>

      <div className="dos-col">
        <div className="caja caja-tabla">
          {invitaciones.length === 0 ? (
            <p className="sm muted nota-tabla">{t.vacio}</p>
          ) : (
            <table className="tabla">
              <thead>
                <tr>
                  <th>{c.codigo}</th>
                  <th>{c.rolSede}</th>
                  <th className="der">{c.usos}</th>
                  <th>{c.vence}</th>
                  <th>{c.estado}</th>
                </tr>
              </thead>
              <tbody>
                {invitaciones.map((i) => (
                  <tr key={i.id} className={i.id === elegida?.id ? "sel" : undefined}>
                    <td className="principal mono">
                      <Link className="fila-enlace" href={`/plataforma/cadenas/${id}/invitaciones?inv=${i.id}`} scroll={false}>
                        {i.codigo}
                      </Link>
                    </td>
                    <td data-l={c.rolSede}>
                      {t.roles[i.rol as keyof typeof t.roles] ?? i.rol} · {i.sede ?? "—"}
                    </td>
                    <td className="der num" data-l={c.usos}>
                      {i.usos} / {i.usosMax ?? "∞"}
                    </td>
                    <td className="num" data-l={c.vence}>
                      {fechaCorta(i.venceEn)}
                    </td>
                    <td>
                      <span className={`insignia ${CLASE[i.estado]}`}>{t.estados[i.estado]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="xs muted nota-tabla">{t.notaLotes}</p>
        </div>

        <div className="caja qr-caja">
          {elegida && svg && url ? (
            <>
              <span className="xs muted">
                {t.roles[elegida.rol as keyof typeof t.roles] ?? elegida.rol} · {elegida.sede ?? "—"} ·{" "}
                {conVariables(t.usosDe, { usos: elegida.usos, max: elegida.usosMax ?? "∞" })}
              </span>
              <div className="qr" role="img" aria-label={conVariables(t.qrAlt, { codigo: elegida.codigo })} dangerouslySetInnerHTML={{ __html: svg }} />
              <span className="codigo-grande">{elegida.codigo}</span>
              <span className="xs muted mono">{url.replace(/^https?:\/\//, "")}</span>
              <div className="grupo-botones centrado">
                <a className="btn btn-primario" href={`/plataforma/invitaciones/${elegida.id}/qr`} download={`qr-${elegida.codigo}.png`}>
                  {t.descargarPng}
                </a>
                <CopiarEnlace url={url} />
              </div>
              {elegida.estado === "vigente" ? (
                <FormularioAccion accion={revocarInvitacionAccion} ocultos={{ invitacionId: elegida.id }} confirmar={t.confirmarRevocar}>
                  <BotonEnviar className="btn btn-peligro btn-chico">{t.revocar}</BotonEnviar>
                </FormularioAccion>
              ) : null}
            </>
          ) : (
            <p className="sm muted">{t.elegi}</p>
          )}
        </div>
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/cadenas/[id]/invitaciones">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaInvitaciones {...props} />
    </Suspense>
  );
}
