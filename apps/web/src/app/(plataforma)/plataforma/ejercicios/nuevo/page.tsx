import Link from "next/link";
import { FormEjercicio } from "@/componentes/plataforma/FormEjercicio";
import { textos } from "@/i18n/es-AR";

const t = textos.plataforma.ejercicios;

/** Nuevo ejercicio global (C-44, mockup 7). */
export default function Pagina() {
  return (
    <>
      <div className="miga">
        <Link href="/plataforma/ejercicios">{textos.plataforma.nav.ejercicios}</Link> / {t.nuevoTitulo}
      </div>
      <div className="cab">
        <div>
          <h1>{t.nuevoTitulo}</h1>
          <p className="muted">{t.nuevoTexto}</p>
        </div>
      </div>
      <FormEjercicio
        datos={{ id: null, nombre: "", equipamiento: "barra", tipo: "peso_reps", musculoPrimario: "pecho", musculosSecundarios: [], instrucciones: "", erroresComunes: "" }}
      />
    </>
  );
}
