import { Suspense } from "react";
import { IngresoConCodigo } from "@/componentes/profesional/IngresoConCodigo";

/** /profesional/ingreso (pública): el formulario lee `?siguiente=` en el navegador, dentro de Suspense. */
export default function PaginaIngresoProfesional() {
  return (
    <Suspense>
      <IngresoConCodigo />
    </Suspense>
  );
}
