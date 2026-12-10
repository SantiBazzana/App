import { LogoProvisorio } from "@/componentes/LogoProvisorio";
import { textos } from "@/i18n/es-AR";

/**
 * Página pública del QR de una máquina (C-38, design D4, mockup 6). La abre quien escanea el QR con la
 * cámara del teléfono en vez de la app. No consulta la base: es la misma para cualquier código, así no
 * revela si la máquina existe ni de qué gimnasio es.
 */
export default function PaginaMaquina() {
  const t = textos.maquinaPublica;
  return (
    <main className="acceso">
      <div className="tarjeta maquina-publica">
        <LogoProvisorio />
        <svg className="qr-grande" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2h-2z" />
        </svg>
        <h1>{t.titulo}</h1>
        <p className="texto-tenue">{t.texto}</p>
        <p className="texto-tenue chico">{t.sinApp}</p>
      </div>
    </main>
  );
}
