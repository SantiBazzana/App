"use client";

import { etiquetas, OBJETIVOS, type MetaDelSocio, type Objetivo } from "@app/shared";
import { useState } from "react";
import { textos } from "@/i18n/es-AR";
import type { TipoDeDia } from "@/lib/panel/nutricion-formato";

const t = textos.panel.nutricion.ficha;

/** Campos del diálogo "Cambiar metas" (C-55, mockup 10): una meta para todos los días, o entreno y descanso. */
export function CamposDeMetas({ vigentes, objetivos }: { vigentes: MetaDelSocio[]; objetivos?: readonly Objetivo[] }) {
  const separadas = vigentes.some((m) => m.tipoDia !== "todos");
  const [modo, setModo] = useState(separadas ? "separado" : "todos");
  const tipos: TipoDeDia[] = modo === "separado" ? ["entreno", "descanso"] : ["todos"];
  const de = (tipo: TipoDeDia) => vigentes.find((m) => m.tipoDia === tipo) ?? vigentes[0];
  const campo = (tipo: TipoDeDia, nombre: string, etiqueta: string, valor: number | null | undefined) => (
    <div className="campo-p">
      <label htmlFor={`meta-${tipo}-${nombre}`}>{etiqueta}</label>
      <input id={`meta-${tipo}-${nombre}`} className="control num" inputMode="decimal" name={`${tipo}-${nombre}`} defaultValue={valor ?? ""} />
    </div>
  );

  return (
    <>
      <div className="dos-campos">
        <div className="campo-p">
          <label htmlFor="meta-objetivo">{t.objetivoCampo}</label>
          <select id="meta-objetivo" className="control" name="objetivo" defaultValue={vigentes[0]?.objetivo ?? "mantener"}>
            {(objetivos ?? OBJETIVOS).map((o) => (
              <option key={o} value={o}>
                {etiquetas.objetivo[o]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo-p">
          <label htmlFor="meta-modo">{t.para}</label>
          <select id="meta-modo" className="control" name="modo" value={modo} onChange={(e) => setModo(e.target.value)}>
            <option value="todos">{t.paraTodos}</option>
            <option value="separado">{t.paraSeparado}</option>
          </select>
        </div>
      </div>
      {tipos.map((tipo) => (
        <fieldset key={tipo} className="metas-dia">
          <legend className={modo === "separado" ? "etiqueta" : "solo-lector"}>{t.tiposDeDia[tipo]}</legend>
          <div className="dos-campos">
            {campo(tipo, "kcal", t.kcal, de(tipo)?.kcal)}
            {campo(tipo, "proteinas", t.proteinas, de(tipo)?.proteinasG)}
            {campo(tipo, "carbohidratos", t.carbohidratos, de(tipo)?.carbohidratosG)}
            {campo(tipo, "grasas", t.grasas, de(tipo)?.grasasG)}
            {campo(tipo, "agua", t.agua2, de(tipo)?.aguaMl)}
          </div>
        </fieldset>
      ))}
    </>
  );
}
