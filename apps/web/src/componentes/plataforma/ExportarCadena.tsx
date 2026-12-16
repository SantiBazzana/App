"use client";

import { useActionState } from "react";
import { exportarCadenaAccion, type EstadoExportacion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import { BotonEnviar, Resultado } from "./FormularioAccion";

const t = textos.plataforma.baja;
const INICIAL: EstadoExportacion = { ok: null, mensaje: null };

/** Datos para el gimnasio (C-54, mockups 3 a 5): genera el ZIP y muestra qué trae y qué nunca. */
export function ExportarCadena({ gimnasioId, generadoEl }: { gimnasioId: string; generadoEl: string | null }) {
  const [estado, enviar] = useActionState(exportarCadenaAccion, INICIAL);
  const listo = estado.exportacion;

  if (!listo) {
    return (
      <form action={enviar} className="accion-baja">
        <input type="hidden" name="gimnasioId" value={gimnasioId} />
        <div>
          <h3>{t.datosTitulo}</h3>
          <p className="sm muted">{generadoEl ? t.datosGenerados(generadoEl) : t.datosTexto}</p>
          <Resultado estado={estado} />
        </div>
        <BotonEnviar className="btn btn-secundario" enviando={t.generando}>
          {t.descargarDatos}
        </BotonEnviar>
      </form>
    );
  }

  return (
    <div className="dos-col abajo">
      <div>
        <div className="caja-cab">
          <h2>{t.datosTitulo}</h2>
          <span className="insignia i-ok" role="status">
            {t.listo}
          </span>
        </div>
        <p className="sm">{t.zipTexto}</p>
        <ul className="lista-chica">
          {t.contenido(listo.cantidades).map((linea) => (
            <li key={linea}>{linea}</li>
          ))}
        </ul>
        <form action={enviar} className="grupo-botones arriba">
          <input type="hidden" name="gimnasioId" value={gimnasioId} />
          <a className="btn btn-primario" href={listo.url} download={listo.nombreArchivo}>
            {t.descargar(listo.nombreArchivo)}
          </a>
          <BotonEnviar className="btn btn-secundario" enviando={t.generando}>
            {t.generarDeNuevo}
          </BotonEnviar>
        </form>
        <p className="xs muted arriba">{t.enlaceVence}</p>
      </div>
      <div className="nota nota-aviso">
        <div>
          <b>{t.nuncaTitulo}</b>
          {t.nuncaTexto}
        </div>
      </div>
    </div>
  );
}
