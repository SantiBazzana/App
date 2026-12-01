import { Suspense } from "react";
import { FormularioIngreso } from "@/componentes/FormularioIngreso";

/** /login (pública). El formulario lee `?siguiente=` en el navegador, dentro de Suspense. */
export default function PaginaLogin() {
  return (
    <main className="acceso">
      <Suspense>
        <FormularioIngreso />
      </Suspense>
    </main>
  );
}
