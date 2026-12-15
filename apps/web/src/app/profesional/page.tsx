import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ETIQUETAS_SECCION_PROFESIONAL, SECCIONES_PROFESIONAL, textosAcceso } from "@app/shared";
import { salirAccion } from "@/app/profesional/acciones";
import { textos } from "@/i18n/es-AR";
import { diaLargo } from "@/lib/compartido/formato";
import { misSocios } from "@/lib/profesional/diario";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.profesional;

async function Socios() {
  await connection();
  const socios = await misSocios(await clienteServidor());
  return (
    <>
      <header className="compartido-fila">
        <div>
          <p className="tutor-gimnasio">{t.marca}</p>
          <h1>{t.sociosTitulo}</h1>
        </div>
        <form action={salirAccion}>
          <button className="enlace" type="submit">
            {t.salir}
          </button>
        </form>
      </header>
      {socios.length === 0 ? <p className="compartido-tarjeta">{t.sociosVacio}</p> : null}
      {socios.map((s) => {
        const ve = SECCIONES_PROFESIONAL.filter((x) => s.secciones.includes(x))
          .map((x) => ETIQUETAS_SECCION_PROFESIONAL[x])
          .join(", ");
        const fecha = diaLargo(s.venceEn.slice(0, 10));
        return (
          <article key={s.accesoId} className="compartido-tarjeta">
            <div className="compartido-fila">
              <h2>{s.nombre ?? textos.profesional.personaSinNombre}</h2>
              <span className="texto-tenue">
                {s.vigente ? t.conAcceso : s.revocadoEn ? t.cortado : t.termino}
              </span>
            </div>
            <p className="texto-tenue">{s.cadena}</p>
            {s.vigente ? (
              <>
                <p>
                  {t.detalleAcceso(
                    ve,
                    fecha,
                    s.puedeEditarMetas ? textosAcceso.editar_metas : textosAcceso.solo_mirar,
                  )}
                </p>
                <Link className="boton boton-primario" href={`/profesional/socio/${s.accesoId}`}>
                  {t.abrirDiario}
                </Link>
              </>
            ) : (
              <p className="texto-tenue">{t.terminoTexto(fecha)}</p>
            )}
          </article>
        );
      })}
    </>
  );
}

export default function PaginaProfesional() {
  return (
    <Suspense fallback={<p className="texto-tenue">{textos.compartido.cargando}</p>}>
      <Socios />
    </Suspense>
  );
}
