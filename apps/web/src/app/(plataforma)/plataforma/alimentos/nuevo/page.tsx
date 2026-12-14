import Link from "next/link";
import { FormAlimento } from "@/componentes/plataforma/FormAlimento";
import { textos } from "@/i18n/es-AR";

const t = textos.plataforma.alimentos;

/** Nuevo alimento global (C-44, mockup 9). */
export default function Pagina() {
  return (
    <>
      <div className="miga">
        <Link href="/plataforma/alimentos">{textos.plataforma.nav.alimentos}</Link> / {t.nuevoTitulo}
      </div>
      <div className="cab">
        <div>
          <h1>{t.nuevoTitulo}</h1>
          <p className="muted">{t.nuevoTexto}</p>
        </div>
      </div>
      <FormAlimento
        datos={{
          id: null,
          nombre: "",
          marca: "",
          categoria: "otros",
          kcal: "",
          proteinas: "",
          carbohidratos: "",
          grasas: "",
          fibra: "",
          azucares: "",
          sodioMg: "",
          sinonimos: "",
          verificado: false,
          porciones: [],
        }}
      />
    </>
  );
}
