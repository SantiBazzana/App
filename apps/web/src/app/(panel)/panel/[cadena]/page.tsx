import { Suspense } from "react";
import { Insignia, Nota } from "@/componentes/panel/Base";
import { Icono } from "@/componentes/panel/Icono";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { resumenDeInicio, type ResumenDeInicio } from "@/lib/panel/inicio";
import { rolPrincipal, seccionesVisibles, type RolDeStaff } from "@/lib/panel/secciones";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel;
const ti = t.inicio;

function Numero({ valor, etiqueta }: { valor: number; etiqueta: string }) {
  return (
    <div className="numero">
      <b>{valor}</b>
      <span>{etiqueta}</span>
    </div>
  );
}

function Numeros({ resumen }: { resumen: ResumenDeInicio }) {
  if (resumen.tipo === "entrenador") {
    return (
      <>
        <div className="numeros">
          <Numero valor={resumen.sociosQueComparten} etiqueta={ti.sociosQueComparten(resumen.sociosQueComparten)} />
        </div>
        <div className="numeros">
          <Nota titulo={ti.consentimientoTitulo}>{ti.consentimientoTexto}</Nota>
        </div>
      </>
    );
  }
  return (
    <div className="numeros">
      <Numero valor={resumen.sedes} etiqueta={ti.sedes(resumen.sedes)} />
      <Numero valor={resumen.socios} etiqueta={ti.socios(resumen.socios)} />
      <Numero valor={resumen.staff} etiqueta={ti.staff(resumen.staff)} />
    </div>
  );
}

function Proximas({ roles }: { roles: RolDeStaff[] }) {
  const esEntrenador = rolPrincipal(roles) === "entrenador";
  return (
    <section className="caja">
      <div className="caja-cab">
        <div>
          <h2>{ti.proximasTitulo}</h2>
          <p className="sm muted">{ti.proximasTexto}</p>
        </div>
        <Insignia tipo="neutra">{t.pronto}</Insignia>
      </div>
      <div className="proximas">
        {seccionesVisibles(roles)
          .filter((s) => !s.disponible && s.id !== "inicio")
          .map((s) => {
            const id = s.id as Exclude<typeof s.id, "inicio">;
            const propia = esEntrenador && id in ti.descripcionesEntrenador ? ti.descripcionesEntrenador[id as keyof typeof ti.descripcionesEntrenador] : null;
            return (
              <div key={id} className="proxima">
                <Icono nombre={id} />
                <div>
                  <b>{t.secciones[id]}</b>
                  <span>{propia ?? ti.descripciones[id]}</span>
                </div>
              </div>
            );
          })}
      </div>
    </section>
  );
}

/** Inicio según el rol (design D7). Sin datos de alimentación (RN-GI-04). */
async function Inicio({ params }: { params: Promise<{ cadena: string }> }) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "inicio");
  const resumen = await resumenDeInicio(await clienteServidor(), ctx);
  const principal = rolPrincipal(ctx.roles);

  return (
    <>
      <div className="cab">
        <div>
          <h1>{ti.saludo(ctx.persona.nombre)}</h1>
          <p className="muted">{ti.bajada(ctx.cadena.nombre)}</p>
          <div className="chips">
            {principal ? <span className="chip rol">{t.roles[principal]}</span> : null}
            {ctx.sedes === "todas" ? (
              <span className="chip">
                <Icono nombre="ubicacion" />
                {ti.todaLaCadena}
              </span>
            ) : (
              ctx.sedes.map((s) => (
                <span key={s.id} className="chip">
                  <Icono nombre="ubicacion" />
                  {s.nombre}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
      <Numeros resumen={resumen} />
      <Proximas roles={ctx.roles} />
    </>
  );
}

export default function PaginaInicio({ params }: PageProps<"/panel/[cadena]">) {
  return (
    <Suspense fallback={<p className="cargando">{t.cargando}</p>}>
      <Inicio params={params} />
    </Suspense>
  );
}
