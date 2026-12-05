"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { textos } from "@/i18n/es-AR";

const t = textos.plataforma;

/** Navegación lateral (en el teléfono, una fila arriba) del panel de plataforma. */
export function NavegacionPlataforma() {
  const ruta = usePathname();
  const enRegistro = ruta.startsWith("/plataforma/registro");
  return (
    <nav className="lateral" aria-label={t.navegacion}>
      <Link href="/plataforma" aria-current={enRegistro ? undefined : "page"}>
        <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
        </svg>
        {t.nav.cadenas}
      </Link>
      <Link href="/plataforma/registro" aria-current={enRegistro ? "page" : undefined}>
        <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
        {t.nav.registro}
      </Link>
      <div className="sep" />
      <p className="xs muted solo-escritorio ayuda-lateral">{t.aviso}</p>
    </nav>
  );
}

/** Pestañas del detalle de una cadena. */
export function PestanasCadena({ id }: { id: string }) {
  const ruta = usePathname();
  const base = `/plataforma/cadenas/${id}`;
  const p = t.detalle.pestanas;
  const pestanas = [
    { href: base, texto: p.marca, activa: ruta === base },
    { href: `${base}/sedes`, texto: p.sedes, activa: ruta.startsWith(`${base}/sedes`) },
    { href: `${base}/invitaciones`, texto: p.invitaciones, activa: ruta.startsWith(`${base}/invitaciones`) },
    { href: `${base}/alta`, texto: p.alta, activa: ruta.startsWith(`${base}/alta`) || ruta.startsWith(`${base}/lotes`) },
  ];
  return (
    <nav className="pestanas" aria-label={t.detalle.secciones}>
      {pestanas.map((x) => (
        <Link key={x.href} href={x.href} aria-current={x.activa ? "page" : undefined}>
          {x.texto}
        </Link>
      ))}
    </nav>
  );
}
