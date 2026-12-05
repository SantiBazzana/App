import Link from "next/link";
import { forbidden } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { LogoProvisorio } from "@/componentes/LogoProvisorio";
import { NavegacionPlataforma } from "@/componentes/plataforma/Navegacion";
import { textos } from "@/i18n/es-AR";
import { exigirSuperadmin } from "@/lib/plataforma/servicio";
import { clienteServidor } from "@/lib/supabase/servidor";
import "./plataforma.css";

const t = textos.plataforma;

/**
 * Control de acceso del panel de plataforma (design D1): sin sesión, el proxy ya mandó a /login;
 * con sesión y sin `es_superadmin`, `forbidden()` muestra la página 403 de la raíz (sin este marco).
 * Cada página y cada acción vuelven a exigirlo, y la base también (D2).
 */
async function Marco({ children }: { children: ReactNode }) {
  await connection();
  const supabase = await clienteServidor();
  const permiso = await exigirSuperadmin(supabase);
  if (!permiso.ok) forbidden();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <>
      <header className="top">
        <div className="top-marca">
          <LogoProvisorio chico />
          <span className="sello">{t.sello}</span>
        </div>
        <div className="top-quien">
          <span className="quien-email">{user?.email}</span>
          <Link className="btn btn-secundario btn-chico" href="/panel">
            {t.irAlPanel}
          </Link>
        </div>
      </header>
      <div className="marco">
        <NavegacionPlataforma />
        <main>{children}</main>
      </div>
    </>
  );
}

export default function LayoutPlataforma({ children }: LayoutProps<"/plataforma">) {
  return (
    <div className="plat">
      <Suspense fallback={<p className="cargando">{t.cargando}</p>}>
        <Marco>{children}</Marco>
      </Suspense>
    </div>
  );
}
