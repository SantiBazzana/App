import Link from "next/link";
import { textos } from "@/i18n/es-AR";

/** 403 (mockup 9 de C-08): sin el marco de la plataforma; `forbidden()` lo muestra con estado 403. */
export default function Prohibido() {
  const t = textos.prohibido;
  return (
    <main className="acceso">
      <div className="tarjeta prohibido">
        <span className="codigo-http" aria-hidden="true">
          403
        </span>
        <h1>{t.titulo}</h1>
        <p className="texto-tenue">{t.texto}</p>
        <Link className="boton boton-primario" href="/panel">
          {t.volver}
        </Link>
      </div>
    </main>
  );
}
