import type { Metadata } from "next";
import { textos } from "@/i18n/es-AR";

/** Datos de salud de otra persona: no se indexa ni viaja como referente. */
export const metadata: Metadata = {
  title: textos.app.titulo,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function LayoutProfesional({ children }: LayoutProps<"/profesional">) {
  return <main className="compartido">{children}</main>;
}
