"use client";

import { MAX_BYTES_CSV } from "@app/shared";
import { startTransition, useActionState, useMemo, useState } from "react";
import { BotonEnviar, Resultado } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { conVariables } from "@/lib/plataforma/formato";
import type { AccionDeFormulario, EstadoAccion, EstadoRevision } from "@/lib/invitaciones/estado";
import type { FilaSalteada } from "@/lib/invitaciones/nucleo";

const t = textos.plataforma.alta;
const FILAS_A_LA_VISTA = 10;

const motivoDe = (f: FilaSalteada) => conVariables(t.motivos[f.motivo], { linea: f.lineaOriginal ?? "" });
const esDuplicado = (f: FilaSalteada) => f.motivo === "YA_ES_SOCIO" || f.motivo === "YA_INVITADO";

/** CSV del reporte para descargar (las filas que no se invitan, con su motivo). */
function csvDelReporte(filas: FilaSalteada[]): string {
  const celda = (s: string | number) => `"${String(s).replaceAll('"', '""')}"`;
  const c = t.columnas;
  return [[c.linea, c.nombre, c.email, c.sede, c.motivo], ...filas.map((f) => [f.linea, f.nombre, f.email, f.sede, motivoDe(f)])]
    .map((fila) => fila.map(celda).join(";"))
    .join("\r\n");
}

/**
 * Alta masiva en tres pasos (C-08 mockup 6, C-36 mockup 8): subir el CSV, revisar (sin guardar nada) e
 * invitar. Las acciones y sus campos ocultos llegan por props: las usan la plataforma y el panel.
 */
export function AltaMasiva({
  ocultos,
  nombreApp,
  revisarAccion,
  confirmarAccion,
}: {
  ocultos: Readonly<Record<string, string>>;
  nombreApp: string;
  revisarAccion: AccionDeFormulario<EstadoRevision>;
  confirmarAccion: AccionDeFormulario;
}) {
  const [revision, revisar, revisando] = useActionState<EstadoRevision, FormData>(revisarAccion, {
    ok: null,
    mensaje: null,
    reporte: null,
  });
  const [confirmacion, confirmar] = useActionState<EstadoAccion, FormData>(confirmarAccion, { ok: null, mensaje: null });
  const [archivo, setArchivo] = useState<{ nombre: string; texto: string } | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [descartado, setDescartado] = useState(false);
  const reporte = !descartado && archivo ? revision.reporte : null;
  const enlaceReporte = useMemo(
    () => (reporte && reporte.salteadas.length > 0 ? `data:text/csv;charset=utf-8,${encodeURIComponent(`﻿${csvDelReporte(reporte.salteadas)}`)}` : null),
    [reporte],
  );

  const elegir = async (lista: FileList | null) => {
    const elegido = lista?.[0];
    if (!elegido) return;
    setErrorLocal(null);
    if (elegido.size > MAX_BYTES_CSV) {
      setErrorLocal(t.erroresArchivo.ARCHIVO_DEMASIADO_GRANDE);
      return;
    }
    const leido = { nombre: elegido.name, texto: await elegido.text() };
    setArchivo(leido);
    setDescartado(false);
    const fd = new FormData();
    for (const [nombre, valor] of Object.entries(ocultos)) fd.set(nombre, valor);
    fd.set("nombreArchivo", leido.nombre);
    fd.set("csv", leido.texto);
    startTransition(() => revisar(fd));
  };

  const selector = (texto: string, clase: string) => (
    <label className={clase}>
      {texto}
      <input className="archivo-oculto" type="file" accept=".csv,text/csv" onChange={(e) => void elegir(e.target.files)} aria-label={t.archivo} />
    </label>
  );

  const paso = reporte ? 2 : 1;
  return (
    <>
      <div className="etapas" aria-label={t.pasos}>
        <span className={paso > 1 ? "paso hecho" : "paso actual"}>
          <b>{paso > 1 ? "✓" : "1"}</b>
          {t.paso1}
        </span>
        <span className="paso-sep" />
        <span className={paso === 2 ? "paso actual" : "paso"}>
          <b>2</b>
          {t.paso2}
        </span>
        <span className="paso-sep" />
        <span className="paso">
          <b>3</b>
          {t.paso3}
        </span>
      </div>

      {!reporte ? (
        <div className="caja">
          <div className="zona-csv">
            <h2>{t.subirTitulo}</h2>
            <p className="sm muted">{t.subirTexto}</p>
            {revisando ? <p className="sm" role="status">{t.revisando}</p> : selector(t.archivo, "btn btn-primario")}
            {errorLocal ? <Resultado estado={{ ok: false, mensaje: errorLocal }} /> : <Resultado estado={revision} />}
          </div>
        </div>
      ) : (
        <div className="caja">
          <div className="caja-cab">
            <div>
              <h2>{reporte.nombreArchivo}</h2>
              <p className="sm muted">{conVariables(t.leidas, { n: reporte.leidas })}</p>
            </div>
            {selector(t.elegirOtro, "btn btn-secundario btn-chico")}
          </div>
          <div className="kpis kpis-4">
            <div className="kpi destacado">
              <b>{reporte.conteo.listas}</b>
              <span>{t.listas}</span>
            </div>
            <div className="kpi">
              <b>{reporte.conteo.conError}</b>
              <span>{t.conError}</span>
            </div>
            <div className="kpi">
              <b>{reporte.conteo.yaSocios}</b>
              <span>{t.yaSocios}</span>
            </div>
            <div className="kpi">
              <b>{reporte.conteo.yaInvitadas}</b>
              <span>{t.yaInvitadas}</span>
            </div>
          </div>
          {reporte.salteadas.length > 0 ? (
            <>
              <h3 className="abajo">{t.noSeInvitan}</h3>
              <table className="tabla">
                <thead>
                  <tr>
                    <th>{t.columnas.linea}</th>
                    <th>{t.columnas.nombre}</th>
                    <th>{t.columnas.email}</th>
                    <th>{t.columnas.sede}</th>
                    <th>{t.columnas.motivo}</th>
                  </tr>
                </thead>
                <tbody>
                  {reporte.salteadas.slice(0, FILAS_A_LA_VISTA).map((f) => (
                    <tr key={`${f.linea}-${f.email}`}>
                      <td className="num" data-l={t.columnas.linea}>
                        {f.linea}
                      </td>
                      <td className="principal">{f.nombre || "—"}</td>
                      <td data-l={t.columnas.email}>{f.email || "—"}</td>
                      <td data-l={t.columnas.sede}>{f.sede || "—"}</td>
                      <td>
                        <span className={esDuplicado(f) ? "insignia i-neutra" : "insignia i-error"}>{motivoDe(f)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {enlaceReporte ? (
                <p className="xs muted arriba">
                  {reporte.salteadas.length > FILAS_A_LA_VISTA ? `${conVariables(t.yMas, { n: reporte.salteadas.length - FILAS_A_LA_VISTA })} ` : null}
                  <a className="enlace-mini" href={enlaceReporte} download={`reporte-${reporte.nombreArchivo}`}>
                    {t.descargarReporte}
                  </a>
                </p>
              ) : null}
            </>
          ) : null}
          <div className="nota nota-info separada">
            <span aria-hidden="true">i</span>
            <span>{conVariables(t.avisoDatos, { app: nombreApp })}</span>
          </div>
          <form action={confirmar} className="grupo-botones">
            {Object.entries(ocultos).map(([nombre, valor]) => (
              <input key={nombre} type="hidden" name={nombre} value={valor} />
            ))}
            <input type="hidden" name="nombreArchivo" value={archivo?.nombre ?? ""} />
            <input type="hidden" name="csv" value={archivo?.texto ?? ""} />
            <BotonEnviar enviando={t.invitando} disabled={reporte.conteo.listas === 0}>
              {reporte.conteo.listas === 0 ? t.nadie : conVariables(t.invitar, { n: reporte.conteo.listas })}
            </BotonEnviar>
            <button type="button" className="btn btn-secundario" onClick={() => setDescartado(true)}>
              {textos.plataforma.cancelar}
            </button>
          </form>
          <Resultado estado={confirmacion} />
        </div>
      )}
    </>
  );
}
