import { textos } from "@/i18n/es-AR";

/** Aviso mientras una página de plataforma lee la sesión y los datos por pedido. */
export function Cargando() {
  return <p className="cargando">{textos.plataforma.cargando}</p>;
}
