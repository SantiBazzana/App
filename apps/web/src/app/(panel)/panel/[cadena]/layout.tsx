import { forbidden } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { RecordarCadena, TemaDelPanel } from "@/componentes/panel/Efectos";
import { BarraSuperior, MarcaCadena } from "@/componentes/panel/Marco";
import { MenuMovil, NavegacionPanel } from "@/componentes/panel/Navegacion";
import { textos } from "@/i18n/es-AR";
import { estiloDeMarca } from "@/lib/panel/marca";
import { rolPrincipal } from "@/lib/panel/secciones";
import { contextoDelPanel } from "@/lib/panel/servidor";

const t = textos.panel;

/**
 * Marco del panel de una cadena (design D3, capa 2): sin sesión el proxy ya mandó a /login, y sin
 * membresía de staff ya respondió 403; acá se vuelve a verificar y `forbidden()` muestra la 403 de la
 * raíz, sin la marca de la cadena. Cada página vuelve a exigir su sección.
 */
async function Marco({ params, children }: { params: Promise<{ cadena: string }>; children: ReactNode }) {
  const { cadena: slug } = await params;
  const ctx = await contextoDelPanel(slug);
  if (ctx.acceso === "prohibido") forbidden();

  const estilo = estiloDeMarca(ctx.cadena.colorAcento, ctx.persona.tema);

  // Cadena suspendida: sin navegación. Las páginas llevan a /suspendida, que muestra el aviso (D2).
  if (ctx.acceso === "suspendida") {
    return (
      <div style={estilo}>
        <TemaDelPanel tema={ctx.persona.tema} />
        <BarraSuperior cadena={ctx.cadena} persona={ctx.persona} rol={null} />
        <main className="centro">{children}</main>
      </div>
    );
  }

  const principal = rolPrincipal(ctx.roles);
  const rol = principal ? t.roles[principal] : null;
  return (
    <div style={estilo}>
      <TemaDelPanel tema={ctx.persona.tema} />
      <RecordarCadena slug={ctx.cadena.slug} />
      <BarraSuperior
        cadena={ctx.cadena}
        persona={ctx.persona}
        rol={rol}
        cadenas={ctx.cadenas}
        menu={
          <MenuMovil
            slug={ctx.cadena.slug}
            roles={ctx.roles}
            cabecera={<MarcaCadena cadena={ctx.cadena} />}
            quien={[ctx.persona.nombre ?? ctx.persona.email, rol].filter(Boolean).join(" · ")}
          />
        }
      />
      <div className="marco">
        <NavegacionPanel slug={ctx.cadena.slug} roles={ctx.roles} />
        <main>{children}</main>
      </div>
    </div>
  );
}

export default function LayoutCadena({ params, children }: LayoutProps<"/panel/[cadena]">) {
  return (
    <Suspense fallback={<p className="cargando">{t.cargando}</p>}>
      <Marco params={params}>{children}</Marco>
    </Suspense>
  );
}
