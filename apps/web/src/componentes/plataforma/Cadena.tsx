import type { Database } from "@app/shared";
import Link from "next/link";
import { cambiarEstadoCadenaAccion, reactivarCadenaAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import { conVariables } from "@/lib/plataforma/formato";
import type { Cadena } from "@/lib/plataforma/servicio";
import { BotonEnviar, FormularioAccion } from "./FormularioAccion";
import { PestanasCadena } from "./Navegacion";

const t = textos.plataforma;
type EstadoCadena = Database["public"]["Enums"]["estado_gimnasio"];

const CLASE_ESTADO: Record<EstadoCadena, string> = { activo: "i-ok", suspendido: "i-aviso", baja: "i-aviso", borrada: "i-neutra" };

export function InsigniaEstadoCadena({ estado }: { estado: EstadoCadena }) {
  return <span className={`insignia ${CLASE_ESTADO[estado]}`}>{t.estadosCadena[estado]}</span>;
}

/** Miga, título con estado, suspender o reactivar y pestañas del detalle de una cadena. */
export function CabeceraCadena({ cadena }: { cadena: Cadena }) {
  const g = cadena.gimnasio;
  const suspendida = g.estado === "suspendido";
  return (
    <>
      <div className="miga">
        <Link href="/plataforma">{t.cadenas.titulo}</Link> / {g.nombre}
      </div>
      <div className="cab">
        <div>
          <h1>
            {g.nombre} <InsigniaEstadoCadena estado={g.estado} />
          </h1>
          <p className="muted mono sm">{conVariables(t.detalle.subtitulo, { slug: g.slug })}</p>
        </div>
        {g.estado === "borrada" ? null : g.estado === "baja" ? (
          <FormularioAccion accion={reactivarCadenaAccion} ocultos={{ gimnasioId: g.id }}>
            <BotonEnviar>{t.baja.reactivar}</BotonEnviar>
          </FormularioAccion>
        ) : (
          <FormularioAccion
            accion={cambiarEstadoCadenaAccion}
            ocultos={{ gimnasioId: g.id, estado: suspendida ? "activo" : "suspendido" }}
            confirmar={suspendida ? undefined : t.detalle.confirmarSuspender}
          >
            <BotonEnviar className={suspendida ? "btn btn-primario" : "btn btn-peligro"}>
              {suspendida ? t.detalle.reactivar : t.detalle.suspender}
            </BotonEnviar>
          </FormularioAccion>
        )}
      </div>
      {g.estado === "baja" ? (
        <div className="nota nota-info separada">
          <div>
            <b>{t.baja.avisoTitulo}</b>
            {t.baja.avisoTexto}
          </div>
        </div>
      ) : null}
      {g.estado === "borrada" ? null : <PestanasCadena id={g.id} />}
    </>
  );
}
