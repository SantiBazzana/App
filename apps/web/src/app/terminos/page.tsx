import { DOCUMENTOS_LEGALES } from "@app/shared";
import type { Metadata } from "next";
import { DocumentoLegal } from "@/componentes/DocumentoLegal";

export const metadata: Metadata = { title: DOCUMENTOS_LEGALES.terminos.titulo };

/** Términos y condiciones (C-06): pública, sin sesión. */
export default function Pagina() {
  return <DocumentoLegal tipo="terminos" />;
}
