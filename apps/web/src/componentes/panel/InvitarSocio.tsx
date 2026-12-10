"use client";

import { useActionState, useState } from "react";
import { crearEnlaceAccion, invitarPorEmailAccion, type EstadoEnlace } from "@/app/(panel)/panel/[cadena]/acciones";
import { BotonEnviar, Resultado } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { Campo } from "./Base";
import { CopiarEnlace, Dialogo, FormDialogo, useCerrarDialogo } from "./Dialogo";
import { Icono } from "./Icono";

const t = textos.panel.socios;
const ti = t.invitarDialogo;
const te = t.enlace;

interface Props {
  cadena: string;
  nombreApp: string;
  sedes: { id: string; nombre: string }[];
  claseBoton?: string;
}

function SelectorSede({ sedes, id }: { sedes: Props["sedes"]; id: string }) {
  return (
    <Campo id={id} etiqueta={ti.sede}>
      {(aria) => (
        <select {...aria} className="control" name="sedeId" defaultValue={sedes[0]?.id ?? ""}>
          {sedes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}

const SIN_ENLACE: EstadoEnlace = { ok: null, mensaje: null, enlace: null };

/** Enlace o QR de un uso (mockup 4): se crea y se muestra con su QR para copiar o descargar. */
function PorEnlace({ cadena, sedes }: Pick<Props, "cadena" | "sedes">) {
  const [estado, crear] = useActionState(crearEnlaceAccion, SIN_ENLACE);
  const cerrar = useCerrarDialogo();
  if (estado.enlace) {
    const e = estado.enlace;
    return (
      <>
        <p className="sm muted">{te.bajada(e.sede, e.vence)}</p>
        {/* SVG generado en el servidor por `qrcode` a partir de la URL de la invitación. */}
        <div className="qr-img" role="img" aria-label={te.qr} dangerouslySetInnerHTML={{ __html: e.qr }} />
        <CopiarEnlace id="enlace-invitacion" etiqueta={te.enlace} url={e.url} />
        <p className="sm muted centrado-txt">
          {te.codigo} <span className="codigo">{e.codigo.replace(/(.{4})(?=.)/g, "$1 ")}</span>
        </p>
        <div className="nota nota-info">
          <div>
            <b>{te.avisoTitulo}</b>
            {te.avisoTexto}
          </div>
        </div>
        <div className="dialogo-pie">
          <a className="btn btn-secundario" href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(e.qr)}`} download={`qr-${e.codigo}.svg`}>
            <Icono nombre="descargar" />
            {te.descargarQr}
          </a>
          <button type="button" className="btn btn-primario" onClick={cerrar}>
            {textos.panel.comun.listo}
          </button>
        </div>
      </>
    );
  }
  return (
    <form action={crear} className="form-col" noValidate>
      <input type="hidden" name="cadena" value={cadena} />
      <SelectorSede sedes={sedes} id="enlace-sede" />
      <p className="xs muted">{ti.venceEnlace}</p>
      <Resultado estado={estado} />
      <div className="dialogo-pie">
        <button type="button" className="btn btn-secundario" onClick={cerrar}>
          {textos.panel.comun.cancelar}
        </button>
        <BotonEnviar enviando={ti.creando}>
          <Icono nombre="enlace" />
          {ti.crearEnlace}
        </BotonEnviar>
      </div>
    </form>
  );
}

function Contenido({ cadena, sedes }: Pick<Props, "cadena" | "sedes">) {
  const [forma, setForma] = useState<"email" | "enlace">("email");
  return (
    <>
      <div className="segmento" role="group" aria-label={ti.forma}>
        <button type="button" aria-pressed={forma === "email"} onClick={() => setForma("email")}>
          {ti.porEmail}
        </button>
        <button type="button" aria-pressed={forma === "enlace"} onClick={() => setForma("enlace")}>
          {ti.enlace}
        </button>
      </div>
      {forma === "email" ? (
        <FormDialogo accion={invitarPorEmailAccion} ocultos={{ cadena }} enviar={ti.mandar} enviando={ti.mandando} icono="mail">
          <Campo id="invitar-nombre" etiqueta={ti.nombre}>
            {(aria) => <input {...aria} className="control" name="nombre" autoComplete="off" maxLength={120} required />}
          </Campo>
          <Campo id="invitar-email" etiqueta={ti.email} ayuda={ti.emailAyuda}>
            {(aria) => <input {...aria} className="control" name="email" type="email" autoComplete="off" required />}
          </Campo>
          <SelectorSede sedes={sedes} id="invitar-sede" />
          <p className="xs muted">{ti.venceEmail}</p>
        </FormDialogo>
      ) : (
        <PorEnlace cadena={cadena} sedes={sedes} />
      )}
    </>
  );
}

/** Botón "Invitar socio" con su diálogo (mockups 3 y 4, design D5). */
export function InvitarSocio({ cadena, nombreApp, sedes, claseBoton }: Props) {
  return (
    <Dialogo
      claseBoton={claseBoton ?? "btn btn-primario"}
      boton={
        <>
          <Icono nombre="mas" />
          {t.invitar}
        </>
      }
      titulo={ti.titulo}
      bajada={ti.bajada(nombreApp)}
    >
      <Contenido cadena={cadena} sedes={sedes} />
    </Dialogo>
  );
}
