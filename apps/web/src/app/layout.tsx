import type { Metadata } from "next";
import { textos } from "@/i18n/es-AR";
import "./globals.css";

export const metadata: Metadata = {
  title: textos.app.titulo,
  description: textos.app.descripcion,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}
