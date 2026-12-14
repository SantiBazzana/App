import type { Metadata } from "next";
import { textos } from "@/i18n/es-AR";

/** El token va en la URL: no se indexa ni viaja como referente. La vista previa no muestra datos. */
export const metadata: Metadata = {
  title: textos.app.titulo,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function LayoutCompartido({ children }: LayoutProps<"/compartido">) {
  return <main className="compartido">{children}</main>;
}
