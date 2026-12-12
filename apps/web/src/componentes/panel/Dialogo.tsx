"use client";

import { useRouter } from "next/navigation";
import { createContext, useActionState, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { BotonEnviar, Resultado } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import type { AccionDeFormulario, EstadoAccion } from "@/lib/invitaciones/estado";
import { Icono, type NombreIcono } from "./Icono";

/**
 * Diálogo del panel (design D9): un `<dialog>` nativo con foco atrapado y Escape para cerrar, abierto
 * desde su propio botón. Lo usan Invitar, Dar de baja, Sumar al equipo y las sedes.
 */

const t = textos.panel.comun;
interface ControlDialogo {
  cerrar: () => void;
  /** Hubo un cambio: al cerrar se vuelve a pedir la página (la fila del diálogo puede desaparecer). */
  huboCambio: () => void;
}
const Control = createContext<ControlDialogo>({ cerrar: () => {}, huboCambio: () => {} });
export const useCerrarDialogo = () => useContext(Control).cerrar;

export function Dialogo(props: {
  boton: ReactNode;
  claseBoton?: string;
  etiquetaBoton?: string;
  titulo: string;
  bajada?: string | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const [abierto, setAbierto] = useState(false);
  const cambio = useRef(false);
  const router = useRouter();
  const control: ControlDialogo = {
    cerrar: () => ref.current?.close(),
    huboCambio: () => {
      cambio.current = true;
    },
  };
  const cerrar = control.cerrar;
  return (
    <>
      <button
        type="button"
        className={props.claseBoton ?? "btn btn-secundario"}
        aria-label={props.etiquetaBoton}
        aria-haspopup="dialog"
        onClick={() => {
          setAbierto(true);
          ref.current?.showModal();
        }}
      >
        {props.boton}
      </button>
      <dialog ref={ref} className="dialogo" aria-labelledby={tituloId} onClose={() => {
          setAbierto(false);
          if (cambio.current) {
            cambio.current = false;
            router.refresh();
          }
        }}
      >
        <div className="cuerpo">
          <div className="dialogo-cab">
            <div>
              <h2 id={tituloId}>{props.titulo}</h2>
              {props.bajada ? <p className="sm muted">{props.bajada}</p> : null}
            </div>
            <button type="button" className="btn btn-fantasma btn-chico" aria-label={t.cerrar} onClick={cerrar}>
              <Icono nombre="cerrar" />
            </button>
          </div>
          {/* Se monta al abrir: cada apertura empieza con el formulario limpio. */}
          {abierto ? <Control.Provider value={control}>{props.children}</Control.Provider> : null}
        </div>
      </dialog>
    </>
  );
}

const INICIAL: EstadoAccion = { ok: null, mensaje: null };

/** Formulario dentro de un diálogo: al salir bien muestra el resultado y un "Listo" que lo cierra. */
export function FormDialogo(props: {
  accion: AccionDeFormulario;
  ocultos: Readonly<Record<string, string>>;
  /** Como función, recibe el estado para marcar el error en su campo (y entonces no se repite abajo). */
  children?: ReactNode | ((estado: EstadoAccion) => ReactNode);
  enviar: ReactNode;
  enviando: string;
  icono?: NombreIcono;
  peligro?: boolean;
}) {
  const [estado, enviar] = useActionState(props.accion, INICIAL);
  const { cerrar, huboCambio } = useContext(Control);
  useEffect(() => {
    if (estado.ok) huboCambio();
  }, [estado, huboCambio]);
  if (estado.ok) {
    return (
      <>
        <Resultado estado={estado} />
        <div className="dialogo-pie">
          <button type="button" className="btn btn-primario" onClick={cerrar} autoFocus>
            {t.listo}
          </button>
        </div>
      </>
    );
  }
  return (
    <form action={enviar} className="form-col" noValidate>
      {Object.entries(props.ocultos).map(([nombre, valor]) => (
        <input key={nombre} type="hidden" name={nombre} value={valor} />
      ))}
      {typeof props.children === "function" ? props.children(estado) : props.children}
      {typeof props.children === "function" ? null : <Resultado estado={estado} />}
      <div className="dialogo-pie">
        <button type="button" className="btn btn-secundario" onClick={cerrar}>
          {t.cancelar}
        </button>
        <BotonEnviar className={props.peligro ? "btn btn-peligro" : "btn btn-primario"} enviando={props.enviando}>
          {props.icono ? <Icono nombre={props.icono} /> : null}
          {props.enviar}
        </BotonEnviar>
      </div>
    </form>
  );
}

/** Botón de una fila que corre una acción (Reenviar, Revocar…), con confirmación opcional. */
export function BotonAccion(props: {
  accion: AccionDeFormulario;
  ocultos: Readonly<Record<string, string>>;
  /** Campos repetidos (p. ej. varios `id` para reenviar a todo un lote). */
  repetidos?: Readonly<Record<string, readonly string[]>>;
  children: ReactNode;
  className?: string;
  confirmar?: string;
  disabled?: boolean;
}) {
  const [estado, enviar] = useActionState(props.accion, INICIAL);
  const [vencido, setVencido] = useState<EstadoAccion | null>(null);
  // El mensaje de la fila se va solo a los pocos segundos.
  useEffect(() => {
    if (!estado.mensaje) return;
    const id = window.setTimeout(() => setVencido(estado), 6000);
    return () => window.clearTimeout(id);
  }, [estado]);
  const visible = vencido !== estado;
  return (
    <form
      action={enviar}
      onSubmit={(e) => {
        if (props.confirmar && !window.confirm(props.confirmar)) e.preventDefault();
      }}
    >
      {Object.entries(props.ocultos).map(([nombre, valor]) => (
        <input key={nombre} type="hidden" name={nombre} value={valor} />
      ))}
      {Object.entries(props.repetidos ?? {}).flatMap(([nombre, valores]) =>
        valores.map((valor) => <input key={`${nombre}-${valor}`} type="hidden" name={nombre} value={valor} />),
      )}
      <BotonEnviar className={props.className ?? "btn btn-secundario btn-chico"} disabled={props.disabled}>
        {props.children}
      </BotonEnviar>
      {visible && estado.mensaje ? (
        <span className={estado.ok ? "xs" : "xs nota-error"} role={estado.ok ? "status" : "alert"}>
          {estado.mensaje}
        </span>
      ) : null}
    </form>
  );
}

/** Campo de solo lectura con el enlace y el botón Copiar (mockup 4). */
export function CopiarEnlace({ url, etiqueta, id }: { url: string; etiqueta: string; id: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="campo-p">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="enlace-copiar">
        <input id={id} className="control" readOnly value={url} onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="btn btn-secundario"
          aria-label={t.copiar}
          onClick={() => void navigator.clipboard?.writeText(url).then(() => setCopiado(true))}
        >
          <Icono nombre={copiado ? "tilde" : "copiar"} />
          <span className="solo-escritorio">{copiado ? t.copiado : t.copiar}</span>
        </button>
      </div>
    </div>
  );
}

/** Copia un texto desde una fila (el enlace de una invitación sin email). */
export function BotonCopiar({ texto, children }: { texto: string; children: ReactNode }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button type="button" className="btn btn-secundario btn-chico" onClick={() => void navigator.clipboard?.writeText(texto).then(() => setCopiado(true))}>
      <Icono nombre={copiado ? "tilde" : "copiar"} />
      {copiado ? t.copiado : children}
    </button>
  );
}
