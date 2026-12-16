"use client";

import { ETAPAS_BORRADO, porcentajeBorrado, type AvanceBorrado as Avance } from "@app/shared";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { pasoDeBorradoAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";

const t = textos.plataforma.borrado;
const numero = new Intl.NumberFormat("es-AR");
/** Tandas seguidas sin avanzar antes de frenar, para no llamar sin fin. */
const SIN_AVANCE_MAX = 3;

const FASES = ETAPAS_BORRADO.filter((e) => e !== "terminado");

/**
 * Avance del borrado (C-54, mockups 7 y 8). Pide tandas mientras la página está abierta; si se
 * corta, «Continuar» sigue desde donde quedó.
 */
export function AvanceBorrado({ gimnasioId, cadena, inicial, empezo }: { gimnasioId: string; cadena: string; inicial: Avance; empezo: string }) {
  const [avance, setAvance] = useState(inicial);
  const [fallo, setFallo] = useState<string | null>(inicial.ultimoError);
  const vivo = useRef(false);
  const corriendo = useRef(false);

  const correr = useCallback(async () => {
    if (corriendo.current) return;
    corriendo.current = true;
    let anterior = "";
    let quietas = 0;
    try {
      while (vivo.current) {
        const paso = await pasoDeBorradoAccion(gimnasioId);
        if (!paso.ok) {
          setFallo(paso.mensaje);
          break;
        }
        setAvance(paso.avance);
        if (paso.avance.etapa === "terminado") break;
        const huella = JSON.stringify(paso.avance);
        quietas = huella === anterior ? quietas + 1 : 0;
        anterior = huella;
        if (quietas >= SIN_AVANCE_MAX) {
          setFallo(textos.plataforma.errores.DESCONOCIDO);
          break;
        }
      }
    } catch {
      setFallo(textos.plataforma.errores.DESCONOCIDO);
    } finally {
      corriendo.current = false;
    }
  }, [gimnasioId]);

  useEffect(() => {
    vivo.current = true;
    // Fuera del cuerpo del efecto: arranca una vez, aun con el doble montaje de desarrollo.
    const arranque = inicial.etapa !== "terminado" && !inicial.ultimoError ? setTimeout(() => void correr(), 0) : undefined;
    return () => {
      vivo.current = false;
      clearTimeout(arranque);
    };
  }, [correr, inicial.etapa, inicial.ultimoError]);

  const terminado = avance.etapa === "terminado";
  const actual = terminado ? FASES.length : FASES.indexOf(avance.etapa as (typeof FASES)[number]);
  const porcentaje = porcentajeBorrado(avance);
  const detalle = {
    archivos: t.de(numero.format(avance.archivosBorrados), numero.format(avance.archivosTotal)),
    personas: t.de(numero.format(avance.personasHechas), numero.format(avance.personasTotal)),
    cadena: t.detalleCadena,
    cuentas: t.de(numero.format(avance.cuentasBorradas), numero.format(avance.cuentasTotal)),
  };

  return (
    <>
      <div className="cab">
        <div>
          <h1>{t.enCurso(cadena)}</h1>
          <p className="muted">{fallo ? t.empezo(empezo) : t.dejarAbierta}</p>
        </div>
      </div>
      <div className="caja caja-angosta">
        {fallo ? (
          <div className="nota nota-error abajo" role="alert">
            <div>
              <b>{t.frenadoTitulo(t.etapas[FASES[actual] ?? "cuentas"])}</b>
              {fallo} {t.frenadoTexto}
            </div>
          </div>
        ) : null}
        <div className="progreso" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100} aria-label={t.avance}>
          <i style={{ width: `${porcentaje}%` }} />
        </div>
        <p className="sm muted num arriba">{porcentaje} %</p>
        <ol className="fases">
          {FASES.map((fase, i) => {
            const clase = i < actual ? "fase hecha" : i === actual ? (fallo ? "fase frenada" : "fase actual") : "fase";
            return (
              <li key={fase} className={clase} aria-current={i === actual ? "step" : undefined}>
                <b aria-hidden="true">{i < actual ? "✓" : i === actual && fallo ? "!" : i + 1}</b>
                <span>{t.etapas[fase]}</span>
                <span className="xs muted num">{detalle[fase]}</span>
              </li>
            );
          })}
        </ol>
        {terminado ? (
          <div className="nota nota-ok arriba" role="status">
            <span>{t.terminado}</span>
            <Link href="/plataforma?bajas=1">{t.verCadena}</Link>
          </div>
        ) : null}
        {fallo && !terminado ? (
          <div className="grupo-botones arriba">
            <button type="button" className="btn btn-primario" onClick={() => {
                setFallo(null);
                void correr();
              }}>
              {t.continuar}
            </button>
          </div>
        ) : null}
        {!terminado ? <p className="xs muted arriba">{t.sinReactivar}</p> : null}
      </div>
    </>
  );
}
