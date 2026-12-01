import { Suspense } from "react";
import { FormularioRecuperar } from "@/componentes/FormularioRecuperar";

/** /recuperar-clave (pública): email → código y contraseña nueva. */
export default function PaginaRecuperarClave() {
  return (
    <main className="acceso">
      <Suspense>
        <FormularioRecuperar />
      </Suspense>
    </main>
  );
}
