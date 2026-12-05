import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LogoProvisorio } from "@/componentes/LogoProvisorio";
import { textos } from "@/i18n/es-AR";
import { clienteServidor } from "@/lib/supabase/servidor";
import { cerrarSesion } from "./acciones";

/** Quién está conectado (dinámico: lee la sesión de las cookies, por eso va dentro de Suspense). */
async function Conectado() {
  // Dinámico por pedido: la sesión (y los relojes que usa Supabase) no se prerenderizan.
  await connection();
  const supabase = await clienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?siguiente=%2Fpanel");
  // C-08: el enlace a la plataforma solo para superadmins (la sección igual exige el permiso).
  const { data: perfil } = await supabase.from("perfil").select("es_superadmin").eq("id", user.id).maybeSingle();
  return (
    <span className="panel-quien">
      {perfil?.es_superadmin ? (
        <Link className="boton boton-secundario" href="/plataforma">
          {textos.panel.plataforma}
        </Link>
      ) : null}
      <span>{user.email}</span>
      <form action={cerrarSesion}>
        <button className="boton boton-secundario" type="submit">{textos.panel.cerrarSesion}</button>
      </form>
    </span>
  );
}

/** /panel provisorio hasta C-35 (mockup 9). Protegido por el proxy y por la verificación de arriba. */
export default function PaginaPanel() {
  return (
    <>
      <header className="panel-top">
        <LogoProvisorio chico />
        <Suspense>
          <Conectado />
        </Suspense>
      </header>
      <main className="panel-vacio">
        <div className="vacio">
          <b>{textos.panel.prontoTitulo}</b>
          <p>{textos.panel.prontoTexto}</p>
        </div>
      </main>
    </>
  );
}
