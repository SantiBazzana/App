"use client";

import { CUERPO_AVISO_MAX, TITULO_AVISO_MAX } from "@app/shared";
import { useEffect, useState } from "react";
import { alcanceAvisoAccion, enviarAvisoAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { textos } from "@/i18n/es-AR";
import { Dialogo, FormDialogo } from "./Dialogo";

const t = textos.panel.avisos;

export interface SedeDeAviso {
  id: string;
  nombre: string;
}

/**
 * Formulario de un aviso (C-43, mockups 1 y 3): destino, segmento, título y texto, con vista previa de
 * la notificación y el número de socios que lo recibirían. Enviar pide confirmación (mockup 2).
 */
export function FormAviso(props: {
  slug: string;
  esJefe: boolean;
  sedes: readonly SedeDeAviso[];
  umbralDias: number;
  inicial: { sedeId: string | null; soloEnRiesgo: boolean };
  nombreDeCadena: string;
}) {
  const unaSola = props.sedes.length === 1 ? (props.sedes[0] ?? null) : null;
  // El admin de una sola sede no elige: sus avisos van a esa sede.
  const [destino, setDestino] = useState<"cadena" | "sede">(
    !props.esJefe || props.inicial.sedeId !== null ? "sede" : "cadena",
  );
  const [sedeId, setSedeId] = useState<string>(props.inicial.sedeId ?? unaSola?.id ?? props.sedes[0]?.id ?? "");
  const [soloEnRiesgo, setSoloEnRiesgo] = useState(props.inicial.soloEnRiesgo);
  const [titulo, setTitulo] = useState("");
  const [cuerpo, setCuerpo] = useState("");
  // El número vale solo para el destino con el que se calculó: al cambiar el destino vuelve a "Calculando…".
  const [resultado, setResultado] = useState<{ clave: string; cantidad: number | null } | null>(null);

  const sedeElegida = destino === "sede" ? sedeId : "";
  const claveDelDestino = `${sedeElegida}|${soloEnRiesgo}`;
  const cantidad = resultado?.clave === claveDelDestino ? resultado.cantidad : null;

  // El alcance se calcula en el servidor con el destino elegido.
  useEffect(() => {
    const fd = new FormData();
    fd.set("cadena", props.slug);
    fd.set("sedeId", sedeElegida);
    fd.set("segmento", soloEnRiesgo ? "riesgo" : "todos");
    let vigente = true;
    void alcanceAvisoAccion(fd).then((r) => {
      if (vigente) setResultado({ clave: claveDelDestino, cantidad: r.cantidad });
    });
    return () => {
      vigente = false;
    };
  }, [props.slug, sedeElegida, soloEnRiesgo, claveDelDestino]);

  const tituloLimpio = titulo.trim();
  const cuerpoLimpio = cuerpo.trim();
  const completo = tituloLimpio.length > 0 && cuerpoLimpio.length > 0 && tituloLimpio.length <= TITULO_AVISO_MAX && cuerpoLimpio.length <= CUERPO_AVISO_MAX;
  const puedeEnviar = completo && cantidad !== null && cantidad > 0 && (destino === "cadena" || sedeId !== "");

  return (
    <div className="avi-dos">
      <div className="avi-form">
        <fieldset className="avi-grupo">
          <legend>{t.destinoTitulo}</legend>
          <div className="avi-radios" role="radiogroup" aria-label={t.destinoTitulo}>
            {props.esJefe ? (
              <label className="avi-radio" data-marcado={destino === "cadena"}>
                <input type="radio" name="destino" checked={destino === "cadena"} onChange={() => setDestino("cadena")} />
                <span>
                  <b>{t.toda}</b>
                  <small>{t.todaAyuda}</small>
                </span>
              </label>
            ) : null}
            <label className="avi-radio" data-marcado={destino === "sede"}>
              <input type="radio" name="destino" checked={destino === "sede"} onChange={() => setDestino("sede")} disabled={!props.esJefe} />
              <span>
                <b>{unaSola && !props.esJefe ? unaSola.nombre : t.sede}</b>
                <small>{t.sedeAyuda}</small>
                {!props.esJefe ? <small>{t.soloJefe}</small> : null}
              </span>
            </label>
          </div>
          {destino === "sede" && props.sedes.length > 1 ? (
            <div className="campo-p">
              <label htmlFor="aviso-sede">{t.sedeEtiqueta}</label>
              <select id="aviso-sede" className="control" value={sedeId} onChange={(e) => setSedeId(e.target.value)}>
                {props.sedes.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </fieldset>

        <fieldset className="avi-grupo">
          <legend>{t.sociosTitulo}</legend>
          <div className="avi-radios" role="radiogroup" aria-label={t.sociosTitulo}>
            <label className="avi-radio" data-marcado={!soloEnRiesgo}>
              <input type="radio" name="segmento" checked={!soloEnRiesgo} onChange={() => setSoloEnRiesgo(false)} />
              <span>
                <b>{t.todos}</b>
              </span>
            </label>
            <label className="avi-radio" data-marcado={soloEnRiesgo}>
              <input type="radio" name="segmento" checked={soloEnRiesgo} onChange={() => setSoloEnRiesgo(true)} />
              <span>
                <b>{t.soloRiesgo}</b>
                <small>{t.soloRiesgoAyuda(props.umbralDias)}</small>
              </span>
            </label>
          </div>
        </fieldset>

        <div className="campo-p">
          <label htmlFor="aviso-titulo">{t.tituloCampo}</label>
          <input id="aviso-titulo" className="control" value={titulo} maxLength={TITULO_AVISO_MAX + 40} onChange={(e) => setTitulo(e.target.value)} aria-describedby="aviso-titulo-ayuda" />
          <span className="avi-contador" id="aviso-titulo-ayuda">
            <span className="ayuda">{t.tituloAyuda}</span>
            <span className={tituloLimpio.length > TITULO_AVISO_MAX ? "error" : "ayuda"}>{t.contador(tituloLimpio.length, TITULO_AVISO_MAX)}</span>
          </span>
        </div>
        <div className="campo-p">
          <label htmlFor="aviso-cuerpo">{t.textoCampo}</label>
          <textarea id="aviso-cuerpo" className="control" rows={4} value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} aria-describedby="aviso-cuerpo-ayuda" />
          <span className="avi-contador" id="aviso-cuerpo-ayuda">
            <span className="ayuda">{t.textoAyuda}</span>
            <span className={cuerpoLimpio.length > CUERPO_AVISO_MAX ? "error" : "ayuda"}>{t.contador(cuerpoLimpio.length, CUERPO_AVISO_MAX)}</span>
          </span>
        </div>

        {puedeEnviar ? (
          <Dialogo boton={t.revisar} claseBoton="btn btn-primario" titulo={t.confirmarTitulo} bajada={t.confirmarTexto(cantidad)}>
            <FormDialogo
              accion={enviarAvisoAccion}
              ocultos={{ cadena: props.slug, sedeId: sedeElegida, segmento: soloEnRiesgo ? "riesgo" : "todos", titulo: tituloLimpio, cuerpo: cuerpoLimpio }}
              enviar={t.enviar}
              enviando={t.enviando}
            >
              <div className="avi-push" aria-hidden="true">
                <span className="avi-app">{props.nombreDeCadena.slice(0, 1)}</span>
                <span>
                  <b>{tituloLimpio}</b>
                  <span>{cuerpoLimpio}</span>
                </span>
              </div>
            </FormDialogo>
          </Dialogo>
        ) : (
          <button type="button" className="btn btn-primario" disabled>
            {t.revisar}
          </button>
        )}
      </div>

      <aside className="avi-lado" aria-label={t.vistaPreviaTitulo}>
        <section className="caja">
          <h2>{t.vistaPreviaTitulo}</h2>
          <p className="muted sm">{t.vistaPreviaAyuda}</p>
          <div className="avi-push" data-testid="vista-previa">
            <span className="avi-app" aria-hidden="true">
              {props.nombreDeCadena.slice(0, 1)}
            </span>
            <span>
              <b>{tituloLimpio || t.vistaPreviaTituloVacio}</b>
              <span>{cuerpoLimpio || t.vistaPreviaTextoVacio}</span>
            </span>
          </div>
        </section>
        <section className="caja" aria-live="polite">
          {cantidad === null ? (
            <p className="muted">{t.calculando}</p>
          ) : cantidad === 0 ? (
            <>
              <p className="avi-destinatarios">{t.sinDestinatarios}</p>
              <p className="muted sm">{t.sinDestinatariosAyuda}</p>
            </>
          ) : (
            <>
              <p className="avi-destinatarios">{t.destinatarios(cantidad)}</p>
              <p className="muted sm">{t.destinatariosAyuda}</p>
            </>
          )}
        </section>
      </aside>
    </div>
  );
}
