import logo from "../../../../design-system/assets/logo.svg";
import { textos } from "@/i18n/es-AR";

/**
 * Logo de la plataforma (provisorio, PA-17), desde la ruta estable del design system.
 * Se dibuja como máscara para que tome el color del tema (el SVG usa currentColor).
 */
export function LogoProvisorio({ chico = false }: { chico?: boolean }) {
  const url = `url(${logo.src})`;
  return (
    <span
      role="img"
      aria-label={textos.app.logoProvisorio}
      className={chico ? "logo logo-chico" : "logo"}
      style={{ maskImage: url, WebkitMaskImage: url }}
    />
  );
}
