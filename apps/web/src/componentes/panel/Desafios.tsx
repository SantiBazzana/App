import type { DesafioDelPanel, EstadoDesafio, FilaRankingPanel } from "@app/shared";
import { borrarDesafioAccion, ocultarAliasAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { textos } from "@/i18n/es-AR";
import { Insignia, type TipoInsignia } from "./Base";
import { Dialogo, FormDialogo } from "./Dialogo";
import { Icono } from "./Icono";

/** Piezas de la sección Desafíos (C-41, mockups 5 a 9). */

const t = textos.panel.desafios;
const tc = textos.panel.comun;

export const rutaDeDesafios = (slug: string) => `/panel/${slug}/desafios`;

const TONOS: Record<EstadoDesafio, TipoInsignia> = { proximo: "info", en_curso: "acento", cerrando: "aviso", terminado: "neutra" };

export function InsigniaDeEstado({ estado }: { estado: EstadoDesafio }) {
  return <Insignia tipo={TONOS[estado]}>{t.estados[estado]}</Insignia>;
}

export function DialogoBorrarDesafio({ slug, d }: { slug: string; d: Pick<DesafioDelPanel, "id" | "titulo" | "participantes"> }) {
  const tb = t.borrar;
  return (
    <Dialogo
      claseBoton="btn btn-borde-peligro"
      boton={
        <>
          <Icono nombre="papelera" />
          {tb.boton}
        </>
      }
      titulo={tb.titulo(d.titulo)}
    >
      <FormDialogo accion={borrarDesafioAccion} ocultos={{ cadena: slug, desafioId: d.id }} enviar={tb.enviar} enviando={tc.guardando} peligro>
        <p>{tb.texto(d.participantes)}</p>
        <p className="sm muted">{tb.nota}</p>
      </FormDialogo>
    </Dialogo>
  );
}

export function DialogoOcultarAlias({ slug, fila }: { slug: string; fila: FilaRankingPanel & { alias: string } }) {
  const to = t.ocultar;
  return (
    <Dialogo claseBoton="btn btn-fantasma btn-chico" boton={to.boton} etiquetaBoton={to.etiqueta(fila.alias)} titulo={to.titulo}>
      <FormDialogo accion={ocultarAliasAccion} ocultos={{ cadena: slug, participacionId: fila.participacion }} enviar={to.enviar} enviando={tc.guardando} peligro>
        <p>{to.texto(fila.posicion)}</p>
        <p className="sm muted">{to.nota}</p>
      </FormDialogo>
    </Dialogo>
  );
}
