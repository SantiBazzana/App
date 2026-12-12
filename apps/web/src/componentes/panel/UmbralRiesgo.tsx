"use client";

import { guardarUmbralAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { useState } from "react";
import { textos } from "@/i18n/es-AR";
import { Dialogo, FormDialogo } from "./Dialogo";

const t = textos.panel.metricas;

/** Cambiar desde cuántos días sin entrenar un socio está en riesgo (mockups 7 y 7b). Solo el Jefe. */
export function DialogoUmbral({ slug, dias }: { slug: string; dias: number }) {
  // Controlado: React limpia el formulario después de la acción y con un error se perdería lo escrito.
  const [escrito, setEscrito] = useState<string | null>(null);
  return (
    <Dialogo boton={t.cambiar} claseBoton="btn btn-secundario btn-chico" titulo={t.dialogoTitulo}>
      <FormDialogo accion={guardarUmbralAccion} ocultos={{ cadena: slug }} enviar={textos.panel.comun.guardar} enviando={textos.panel.comun.guardar}>
        {(estado) => {
          const error = estado.ok === false ? estado.mensaje : null;
          return (
            <div className="campo-p">
              <label htmlFor="umbral-dias">{t.dialogoCampo}</label>
              <span className="met-con-unidad">
                <input
                  id="umbral-dias"
                  name="dias"
                  className="control num"
                  inputMode="numeric"
                  maxLength={2}
                  value={escrito ?? String(dias)}
                  onChange={(e) => setEscrito(e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby="umbral-nota"
                />
                <span className="muted">{t.dialogoUnidad}</span>
              </span>
              <span id="umbral-nota" className={error ? "error" : "ayuda"} role={error ? "alert" : undefined}>
                {error ?? t.dialogoAyuda}
              </span>
            </div>
          );
        }}
      </FormDialogo>
    </Dialogo>
  );
}
