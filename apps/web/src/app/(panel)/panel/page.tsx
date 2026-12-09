import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LogoProvisorio } from "@/componentes/LogoProvisorio";
import { Icono } from "@/componentes/panel/Icono";
import { BotonCerrarSesion, MiniCadena, etiquetaDeRol } from "@/componentes/panel/Marco";
import { textos } from "@/i18n/es-AR";
import { cadenasDelStaff } from "@/lib/panel/contexto";
import { COOKIE_CADENA, destinoDeEntrada, type CadenaDelStaff } from "@/lib/panel/entrada";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel;

/** Entrada al panel (design D1): lleva a la cadena, muestra el selector o explica que no hay acceso. */
async function Entrada() {
  await connection();
  const supabase = await clienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?siguiente=%2Fpanel");

  const [cadenas, perfil, almacen] = await Promise.all([
    cadenasDelStaff(supabase, user.id),
    supabase.from("perfil").select("es_superadmin").eq("id", user.id).maybeSingle(),
    cookies(),
  ]);
  const destino = destinoDeEntrada({
    cadenas,
    recordada: almacen.get(COOKIE_CADENA)?.value ?? null,
    esSuperadmin: perfil.data?.es_superadmin ?? false,
  });

  if (destino.tipo === "cadena") redirect(`/panel/${destino.slug}`);
  if (destino.tipo === "plataforma") redirect("/plataforma");
  if (destino.tipo === "selector") return <Selector cadenas={destino.cadenas} email={user.email ?? ""} />;
  return <SinAcceso email={user.email ?? ""} />;
}

function Selector({ cadenas, email }: { cadenas: CadenaDelStaff[]; email: string }) {
  return (
    <div className="tarjeta-centro">
      <LogoProvisorio chico />
      <div>
        <h1>{t.entrada.titulo}</h1>
        <p className="muted sm">{t.entrada.texto}</p>
      </div>
      <div className="cadenas-entrada">
        {cadenas.map((c) => (
          <Link key={c.id} className="cadena-entrada" href={`/panel/${c.slug}`}>
            <MiniCadena cadena={c} grande />
            <span className="txt">
              <b>{c.nombre}</b>
              <span className="sm muted">{etiquetaDeRol(c)}</span>
            </span>
            <span className="flecha">
              <Icono nombre="flecha" />
            </span>
          </Link>
        ))}
      </div>
      <div className="pie-caja">
        <span>{email}</span>
        <BotonCerrarSesion conTexto="siempre" />
      </div>
    </div>
  );
}

function SinAcceso({ email }: { email: string }) {
  return (
    <div className="tarjeta-centro centrada">
      <LogoProvisorio chico />
      <span className="burbuja">
        <Icono nombre="candado" />
      </span>
      <h1>{t.sinAcceso.titulo}</h1>
      <p className="muted">{t.sinAcceso.texto}</p>
      <p className="sm muted">{t.sinAcceso.ayuda}</p>
      <div className="pie-caja">
        <span>{email}</span>
        <BotonCerrarSesion conTexto="siempre" />
      </div>
    </div>
  );
}

export default function PaginaEntrada() {
  return (
    <main className="centro pleno">
      <Suspense fallback={<p className="cargando">{t.cargando}</p>}>
        <Entrada />
      </Suspense>
    </main>
  );
}
