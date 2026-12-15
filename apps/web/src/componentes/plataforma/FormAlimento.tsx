"use client";

import { CATEGORIAS_ALIMENTO, etiquetas } from "@app/shared";
import Link from "next/link";
import { startTransition, useActionState, useId, useState } from "react";
import { guardarAlimentoGlobalAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { Resultado } from "./FormularioAccion";

const t = textos.plataforma.alimentos;

export interface DatosAlimento {
  id: string | null;
  nombre: string;
  marca: string;
  categoria: string;
  kcal: string;
  proteinas: string;
  carbohidratos: string;
  grasas: string;
  fibra: string;
  azucares: string;
  sodioMg: string;
  codigoBarras: string;
  sinonimos: string;
  verificado: boolean;
  porciones: { nombre: string; gramos: string }[];
}

/** Alta y edición de un alimento global (C-44, mockup 9): valores por 100 g, porciones y verificación. */
export function FormAlimento({ datos }: { datos: DatosAlimento }) {
  const [estado, enviar, pendiente] = useActionState<EstadoAccion, FormData>(guardarAlimentoGlobalAccion, { ok: null, mensaje: null });
  const [porciones, setPorciones] = useState(datos.porciones.map((p, i) => ({ ...p, clave: i })));
  const [siguiente, setSiguiente] = useState(datos.porciones.length);
  const [verificado, setVerificado] = useState(datos.verificado);
  const id = useId();

  const macro = (campo: string, etiqueta: string, valor: string, requerido = true) => (
    <div className="campo-p">
      <label htmlFor={`${id}-${campo}`}>{etiqueta}</label>
      <input
        className="control num"
        id={`${id}-${campo}`}
        name={campo}
        defaultValue={valor}
        inputMode="decimal"
        required={requerido}
      />
    </div>
  );

  return (
    <div className="caja caja-ancha">
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          // Sin `action`, React no vacía el formulario cuando la acción falla: no se pierde lo escrito.
          e.preventDefault();
          const datos = new FormData(e.currentTarget);
          startTransition(() => enviar(datos));
        }}
      >
        {datos.id ? (
          <>
            <input type="hidden" name="id" value={datos.id} />
            <input type="hidden" name="verificadoActual" value={datos.verificado ? "1" : "0"} />
          </>
        ) : null}
        <div className="form form-2">
          <div className="campo-p">
            <label htmlFor={`${id}-nombre`}>{t.nombre}</label>
            <input className="control" id={`${id}-nombre`} name="nombre" defaultValue={datos.nombre} maxLength={120} required />
          </div>
          <div className="campo-p">
            <label htmlFor={`${id}-categoria`}>{t.categoria}</label>
            <select className="control" id={`${id}-categoria`} name="categoria" defaultValue={datos.categoria}>
              {CATEGORIAS_ALIMENTO.map((c) => (
                <option key={c} value={c}>
                  {etiquetas.categoriaAlimento[c]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form form-2">
          <div className="campo-p">
            <label htmlFor={`${id}-marca`}>{t.marca}</label>
            <input className="control" id={`${id}-marca`} name="marca" defaultValue={datos.marca} maxLength={80} />
          </div>
          <div className="campo-p">
            <label htmlFor={`${id}-sinonimos`}>{t.sinonimos}</label>
            <input className="control" id={`${id}-sinonimos`} name="sinonimos" defaultValue={datos.sinonimos} />
          </div>
        </div>
        <div className="campo-p">
          <label htmlFor={`${id}-codigo`}>{t.codigoBarras}</label>
          <input className="control num" id={`${id}-codigo`} name="codigoBarras" defaultValue={datos.codigoBarras} inputMode="numeric" maxLength={14} aria-describedby={`${id}-codigo-ayuda`} />
          <p className="xs muted" id={`${id}-codigo-ayuda`}>{t.codigoBarrasAyuda}</p>
        </div>
        <div>
          <b className="sm">{t.valores}</b>
          <div className="grilla-macros arriba">
            {macro("kcal", t.kcal, datos.kcal)}
            {macro("proteinas", t.proteinas, datos.proteinas)}
            {macro("carbohidratos", t.carbohidratos, datos.carbohidratos)}
            {macro("grasas", t.grasas, datos.grasas)}
          </div>
          <div className="grilla-macros arriba">
            {macro("fibra", t.fibra, datos.fibra, false)}
            {macro("azucares", t.azucares, datos.azucares, false)}
            {macro("sodioMg", t.sodio, datos.sodioMg, false)}
          </div>
        </div>
        <div>
          <b className="sm">{t.porciones}</b>
          {porciones.map((p) => (
            <div className="porcion" key={p.clave}>
              <div className="campo-p">
                <label htmlFor={`${id}-pn${p.clave}`}>{t.porcionNombre}</label>
                <input className="control" id={`${id}-pn${p.clave}`} name="porcionNombre" defaultValue={p.nombre} maxLength={40} />
              </div>
              <div className="campo-p">
                <label htmlFor={`${id}-pg${p.clave}`}>{t.porcionGramos}</label>
                <input className="control num" id={`${id}-pg${p.clave}`} name="porcionGramos" defaultValue={p.gramos} inputMode="decimal" />
              </div>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => setPorciones((l) => l.filter((x) => x.clave !== p.clave))}>
                {t.quitarPorcion}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn-secundario btn-chico arriba"
            onClick={() => {
              setPorciones((l) => [...l, { nombre: "", gramos: "", clave: siguiente }]);
              setSiguiente(siguiente + 1);
            }}
          >
            {t.agregarPorcion}
          </button>
        </div>
        <div className="interruptor">
          <div>
            <b id={`${id}-v`}>{t.verificadoTitulo}</b>
            <p className="xs muted">{t.verificadoTexto}</p>
          </div>
          <input type="hidden" name="verificado" value={verificado ? "1" : "0"} />
          <button type="button" className="switch" role="switch" aria-checked={verificado} aria-labelledby={`${id}-v`} onClick={() => setVerificado(!verificado)} />
        </div>
        <Resultado estado={estado} />
        <div className="grupo-botones">
          <button className="btn btn-primario" type="submit" disabled={pendiente} aria-busy={pendiente}>
            {pendiente ? textos.plataforma.catalogo.guardando : textos.plataforma.catalogo.guardar}
          </button>
          <Link className="btn btn-secundario" href="/plataforma/alimentos">
            {textos.plataforma.cancelar}
          </Link>
        </div>
      </form>
    </div>
  );
}
