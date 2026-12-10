"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  abrirMostradorAccion,
  cerrarMostradorAccion,
  seguirMostradorAccion,
  type EstadoMostrador,
} from "@/app/(panel)/panel/[cadena]/acciones";
import { Resultado } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { Insignia } from "./Base";
import { Icono } from "./Icono";

const t = textos.panel.socios.mostrador;

/** Cada cuánto se renueva (vence a los 15 minutos) y cada cuánto se miran los usos. */
const RENOVAR_MS = 10 * 60_000;
const MIRAR_MS = 15_000;

const legible = (codigo: string) => codigo.replace(/(.{4})(?=.)/g, "$1 ");
const reloj = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const INICIAL: EstadoMostrador = { ok: null, mensaje: null, codigo: null };

/**
 * Código de mostrador desde el panel (mockups 10–12, design D6, RN-AU-07): se elige la sede, se abre,
 * se muestra el código en grande y el QR, se renueva solo cada 10 minutos mientras la pestaña está
 * abierta y se cierra a mano. Si se cierra la pestaña, vence solo a los 15 minutos.
 */
export function Mostrador({ cadena, nombreApp, sedes }: { cadena: string; nombreApp: string; sedes: { id: string; nombre: string }[] }) {
  const [abierto, abrir, abriendo] = useActionState(abrirMostradorAccion, INICIAL);
  const [vivo, setVivo] = useState<{ id: string; venceEn: number; usos: number; renovadoEn: number } | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const ultimoAbierto = useRef<string | null>(null);

  // Un código recién abierto pasa a ser el vivo.
  useEffect(() => {
    const c = abierto.codigo;
    if (!c || ultimoAbierto.current === c.id) return;
    ultimoAbierto.current = c.id;
    setVivo({ id: c.id, venceEn: new Date(c.venceEn).getTime(), usos: c.usos, renovadoEn: Date.now() });
    setAviso(null);
  }, [abierto]);

  // Reloj de un segundo y seguimiento: usos cada 15 s, renovación cada 10 min.
  useEffect(() => {
    if (!vivo) return;
    const tic = window.setInterval(() => setAhora(Date.now()), 1000);
    const mirar = window.setInterval(() => {
      const renovar = Date.now() - vivo.renovadoEn >= RENOVAR_MS;
      void seguirMostradorAccion(cadena, vivo.id, renovar).then((r) => {
        if (!r.ok) {
          setVivo(null);
          setAviso({ ok: false, mensaje: r.mensaje });
          return;
        }
        setVivo((v) => (v && v.id === vivo.id ? { ...v, venceEn: new Date(r.venceEn).getTime(), usos: r.usos, renovadoEn: renovar ? Date.now() : v.renovadoEn } : v));
      });
    }, MIRAR_MS);
    return () => {
      window.clearInterval(tic);
      window.clearInterval(mirar);
    };
  }, [cadena, vivo]);

  const codigo = abierto.codigo && vivo && abierto.codigo.id === vivo.id ? abierto.codigo : null;
  const sede = codigo ? (sedes.find((s) => s.id === codigo.sedeId)?.nombre ?? "") : "";

  if (codigo && vivo) {
    const proximaRenovacion = vivo.renovadoEn + RENOVAR_MS - ahora;
    return (
      <section className="caja">
        <div className="caja-cab">
          <div>
            <h2>{t.titulo(sede)}</h2>
            <p className="sm muted">{t.bajada}</p>
          </div>
          <Insignia tipo="ok">{t.abierto}</Insignia>
        </div>
        <div className="mostrador">
          <div className="mostrador-texto">
            <div>
              <p className="sm muted">{t.escribir}</p>
              <div className="codigo-grande" aria-label={codigo.codigo.split("").join(" ")}>
                {legible(codigo.codigo)}
              </div>
            </div>
            <ol className="pasos-socio">
              <li>{t.paso1(nombreApp)}</li>
              <li>{t.paso2}</li>
              <li>{t.paso3(sede)}</li>
            </ol>
            <div className="relojes">
              <span className="reloj">
                <Icono nombre="regenerar" />
                {t.renueva} <b>{reloj(proximaRenovacion)}</b>
              </span>
              <span className="reloj" aria-live="polite">
                <Icono nombre="socios" />
                <b>{vivo.usos}</b> {t.sumadas(vivo.usos)}
              </span>
            </div>
            <div className="grupo-botones">
              <button
                type="button"
                className="btn btn-secundario"
                onClick={() => {
                  const id = vivo.id;
                  void cerrarMostradorAccion(cadena, id).then((r) => {
                    setAviso(r);
                    if (r.ok) setVivo(null);
                  });
                }}
              >
                <Icono nombre="cerrar" />
                {t.cerrar}
              </button>
            </div>
          </div>
          {/* SVG generado en el servidor por `qrcode` con el enlace de la invitación. */}
          <div className="qr-img" role="img" aria-label={t.qr} dangerouslySetInnerHTML={{ __html: codigo.qr }} />
        </div>
        {aviso ? <Resultado estado={{ ok: aviso.ok, mensaje: aviso.mensaje }} /> : null}
      </section>
    );
  }

  return (
    <>
      <div className="nota nota-info abajo">
        <div>
          <b>{t.ayudaTitulo}</b>
          {t.ayudaTexto}
        </div>
      </div>
      <section className="caja">
        <h2 className="abajo">{t.elegir}</h2>
        {sedes.length === 0 ? (
          <p className="sm muted">{t.sinSedes}</p>
        ) : (
          <div className="elegir-sede">
            {sedes.map((s) => (
              <form key={s.id} action={abrir}>
                <input type="hidden" name="cadena" value={cadena} />
                <input type="hidden" name="sedeId" value={s.id} />
                <button type="submit" className="op-sede" disabled={abriendo}>
                  <span>
                    <Icono nombre="sedes" />
                    {s.nombre}
                  </span>
                  <Icono nombre="der" />
                </button>
              </form>
            ))}
          </div>
        )}
        {abriendo ? (
          <p className="sm muted arriba" role="status">
            {t.abriendo}
          </p>
        ) : null}
        <Resultado estado={aviso ?? abierto} />
      </section>
    </>
  );
}
