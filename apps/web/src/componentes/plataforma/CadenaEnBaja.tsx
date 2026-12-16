import { borrableDesde, diasParaBorrar, type ResumenBorrado } from "@app/shared";
import Link from "next/link";
import { reactivarCadenaAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import { fechaCorta, fechaDiaMes } from "@/lib/plataforma/formato";
import type { Cadena } from "@/lib/plataforma/servicio";
import { BorrarCadena } from "./BorrarCadena";
import { InsigniaEstadoCadena } from "./Cadena";
import { ExportarCadena } from "./ExportarCadena";
import { BotonEnviar, FormularioAccion } from "./FormularioAccion";
import { PestanasCadena } from "./Navegacion";

const t = textos.plataforma.baja;

/** Detalle de una cadena dada de baja (C-54, mockups 3 a 6): el plazo y las tres cosas que se pueden hacer. */
export function CadenaEnBaja({
  cadena,
  resumen,
  generadoEl,
}: {
  cadena: Cadena;
  resumen: ResumenBorrado;
  generadoEl: string | null;
}) {
  const g = cadena.gimnasio;
  const bajaEn = new Date(g.baja_en ?? g.actualizado_en);
  const desde = borrableDesde(bajaEn);
  const faltan = diasParaBorrar(bajaEn, new Date());
  const vencido = faltan === 0;
  return (
    <>
      <div className="miga">
        <Link href="/plataforma">{textos.plataforma.cadenas.titulo}</Link> / {g.nombre}
      </div>
      <div className="cab">
        <div>
          <h1>
            {g.nombre} <InsigniaEstadoCadena estado={g.estado} />
          </h1>
          <p className="muted mono sm">{t.subtitulo(g.slug, resumen.socios, resumen.personal)}</p>
        </div>
      </div>
      <PestanasCadena id={g.id} />
      <div className="kpis plazo">
        <div className="kpi">
          <span>{t.dadaDeBaja}</span>
          <b>{fechaCorta(bajaEn)}</b>
        </div>
        <div className="kpi">
          <span>{t.borrableDesde}</span>
          <b>{fechaCorta(desde)}</b>
        </div>
        <div className={vencido ? "kpi destacado" : "kpi"}>
          <span>{vencido ? t.plazo : t.faltan}</span>
          <b>{vencido ? t.vencido : t.dias(faltan)}</b>
        </div>
      </div>
      {vencido ? null : (
        <div className="nota nota-info abajo">
          <div>
            <b>{t.avisadosTitulo}</b>
            {t.avisadosTexto(fechaDiaMes(desde))}
          </div>
        </div>
      )}
      <div className="caja">
        <ExportarCadena gimnasioId={g.id} generadoEl={generadoEl} />
        <FormularioAccion accion={reactivarCadenaAccion} ocultos={{ gimnasioId: g.id }} className="accion-baja">
          <div>
            <h3>{t.reactivarTitulo}</h3>
            <p className="sm muted">{vencido ? t.reactivarTodavia : t.reactivarTexto}</p>
          </div>
          <BotonEnviar className="btn btn-secundario">{t.reactivar}</BotonEnviar>
        </FormularioAccion>
      </div>
      {vencido ? (
        <BorrarCadena gimnasioId={g.id} cadena={g.nombre} slug={g.slug} resumen={resumen} />
      ) : (
        <section className="zona-peligro separada">
          <div>
            <h3>{textos.plataforma.borrado.titulo}</h3>
            <p className="sm muted">{textos.plataforma.borrado.seHabilita(fechaDiaMes(desde))}</p>
          </div>
          <button type="button" className="btn btn-peligro" disabled>
            {textos.plataforma.borrado.boton}
          </button>
        </section>
      )}
    </>
  );
}
