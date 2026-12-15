"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { textos } from "@/i18n/es-AR";

const t = textos.plataforma;

/** Navegación lateral (en el teléfono, una fila arriba) del panel de plataforma. */
export function NavegacionPlataforma() {
  const ruta = usePathname();
  const activa = (base: string) => ruta.startsWith(base);
  const enSeccion = ["registro", "ejercicios", "alimentos", "codigos-de-barras", "consentimientos"].some((s) => activa(`/plataforma/${s}`));
  return (
    <nav className="lateral" aria-label={t.navegacion}>
      <Link href="/plataforma" aria-current={enSeccion ? undefined : "page"}>
        <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />
        </svg>
        {t.nav.cadenas}
      </Link>
      <Link href="/plataforma/ejercicios" aria-current={activa("/plataforma/ejercicios") ? "page" : undefined}>
        <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" />
        </svg>
        {t.nav.ejercicios}
      </Link>
      <Link href="/plataforma/alimentos" aria-current={activa("/plataforma/alimentos") ? "page" : undefined}>
        <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 11h14a7 7 0 0 1-14 0ZM8 11a4 4 0 0 1 8 0M12 4v3" />
        </svg>
        {t.nav.alimentos}
      </Link>
      <Link href="/plataforma/codigos-de-barras" aria-current={activa("/plataforma/codigos-de-barras") ? "page" : undefined}>
        <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 5v14M8 5v14M12 5v14M16 5v14M20 5v14" />
        </svg>
        {t.nav.codigosDeBarras}
      </Link>
      <Link href="/plataforma/consentimientos" aria-current={activa("/plataforma/consentimientos") ? "page" : undefined}>
        <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3ZM9 12l2 2 4-4" />
        </svg>
        {t.nav.consentimientos}
      </Link>
      <Link href="/plataforma/registro" aria-current={activa("/plataforma/registro") ? "page" : undefined}>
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
