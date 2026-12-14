"use client";

import { formatearCodigoTutor, VINCULOS_TUTOR } from "@app/shared";
import { useActionState, useState } from "react";
import {
  confirmarCodigoTutorAccion,
  revocarTutorAccion,
  verCodigoTutorAccion,
  type EstadoCodigoTutor,
} from "@/app/(panel)/panel/[cadena]/acciones";
import { BotonEnviar, Resultado } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { Campo } from "./Base";
import { Dialogo, FormDialogo, useCerrarDialogo } from "./Dialogo";

const t = textos.panel.socios.tutor;
const tt = textos.tutor;
const SIN_SOCIO: EstadoCodigoTutor = { ok: null, mensaje: null, socio: null, codigo: "" };

/** Mockups 12 y 13: cargar el código que muestra la app del menor y registrar la firma del tutor. */
export function AutorizarMenor({ cadena }: { cadena: string }) {
  return (
    <Dialogo claseBoton="btn btn-secundario" boton={t.autorizar} titulo={t.autorizar} bajada={t.bajada}>
      <Pasos cadena={cadena} />
    </Dialogo>
  );
}

function Pasos({ cadena }: { cadena: string }) {
  const [estado, buscar] = useActionState(verCodigoTutorAccion, SIN_SOCIO);
  const cerrar = useCerrarDialogo();
  const [declara, setDeclara] = useState(false);
  const socio = estado.socio;

  if (!socio) {
    return (
      <form action={buscar} className="form-col" noValidate>
        <input type="hidden" name="cadena" value={cadena} />
        <Campo id="tutor-codigo" etiqueta={t.codigo}>
          {(aria) => <input {...aria} className="control" name="codigo" defaultValue={estado.codigo} autoComplete="off" maxLength={9} />}
        </Campo>
        <Resultado estado={estado} />
        <div className="dialogo-pie">
          <button type="button" className="btn btn-secundario" onClick={cerrar}>
            {textos.panel.comun.cancelar}
          </button>
          <BotonEnviar className="btn btn-primario" enviando={textos.panel.comun.guardando}>
            {textos.panel.comun.buscar}
          </BotonEnviar>
        </div>
      </form>
    );
  }

  return (
    <FormDialogo
      accion={confirmarCodigoTutorAccion}
      ocultos={{ cadena, codigo: estado.codigo }}
      enviar={t.registrar}
      enviando={textos.panel.comun.guardando}
    >
      <dl className="datos-fijos">
        <div>
          <dt>{t.socio}</dt>
          <dd>{socio.nombre}</dd>
        </div>
        <div>
          <dt>{t.nacimiento}</dt>
          <dd>{t.nacidoEl(socio.nacimiento, socio.edad)}</dd>
        </div>
        <div>
          <dt>{t.sede}</dt>
          <dd>{socio.sedes}</dd>
        </div>
        <div>
          <dt>{t.codigo}</dt>
          <dd>{formatearCodigoTutor(estado.codigo)}</dd>
        </div>
      </dl>
      <Campo id="tutor-nombre" etiqueta={t.nombreTutor}>
        {(aria) => <input {...aria} className="control" name="nombre" autoComplete="off" maxLength={120} />}
      </Campo>
      <Campo id="tutor-vinculo" etiqueta={tt.vinculo}>
        {(aria) => (
          <select {...aria} className="control" name="vinculo" defaultValue={VINCULOS_TUTOR[0]}>
            {VINCULOS_TUTOR.map((v) => (
              <option key={v} value={v}>
                {tt.vinculos[v]}
              </option>
            ))}
          </select>
        )}
      </Campo>
      <label className="declaracion">
        <input type="checkbox" name="declara" checked={declara} onChange={(e) => setDeclara(e.target.checked)} />
        <span>{t.declaracion}</span>
      </label>
    </FormDialogo>
  );
}

export interface DatosDeAutorizacion {
  tutor: string;
  vinculo: string;
  como: string;
  desde: string;
}

/** Mockup 14: el detalle de la autorización vigente y la revocación a pedido del tutor. */
export function AutorizacionDelTutor(props: { cadena: string; usuarioId: string; nombre: string; datos: DatosDeAutorizacion }) {
  const { datos } = props;
  return (
    <Dialogo
      claseBoton="btn btn-fantasma btn-chico"
      boton={t.boton}
      etiquetaBoton={t.verDe(props.nombre)}
      titulo={props.nombre}
    >
      <FormDialogo
        accion={revocarTutorAccion}
        ocultos={{ cadena: props.cadena, usuarioId: props.usuarioId }}
        enviar={t.revocar}
        enviando={textos.panel.comun.guardando}
        peligro
      >
        <dl className="datos-fijos">
          <div>
            <dt>{t.vigente}</dt>
            <dd>{datos.desde}</dd>
          </div>
          <div>
            <dt>{t.tutor}</dt>
            <dd>{`${datos.tutor} (${datos.vinculo})`}</dd>
          </div>
          <div>
            <dt>{t.como}</dt>
            <dd>{datos.como}</dd>
          </div>
        </dl>
        <p className="sm muted">{t.efecto(props.nombre)}</p>
      </FormDialogo>
    </Dialogo>
  );
}
