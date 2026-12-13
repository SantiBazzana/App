import type { AvisoDelPanel } from "@app/shared";
import { Suspense } from "react";
import { EstadoVacio, Tabla } from "@/componentes/panel/Base";
import { FormAviso } from "@/componentes/panel/FormAviso";
import { Cabecera } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { AVISOS_POR_DIA, avisosDelPanel, restantesHoy } from "@/lib/panel/avisos";
import { exigirSeccion } from "@/lib/panel/guardas";
import { numero } from "@/lib/panel/desafios-formato";
import { umbralDe } from "@/lib/panel/metricas";
import { rolPrincipal } from "@/lib/panel/secciones";
import { listarSedes } from "@/lib/panel/sedes";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { fechaHora } from "@/lib/plataforma/formato";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.avisos;

const autorDe = (a: AvisoDelPanel) => [a.autor_nombre, a.autor_apellido].filter(Boolean).join(" ") || "—";
const destinoDe = (a: AvisoDelPanel) =>
  t.destino(a.sede_nombre ?? t.destinoToda, a.solo_en_riesgo ? t.segmentoRiesgo : t.segmentoTodos);

function Restan({ n }: { n: number }) {
  return (
    <p className="avi-restan muted sm" role="status">
      {t.restan(n, AVISOS_POR_DIA)}
    </p>
  );
}

/** Avisos a los socios (mockups 1 a 5): formulario con vista previa, límite del día e historial. */
async function Avisos({ params, searchParams }: PageProps<"/panel/[cadena]/avisos">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "avisos");
  const supabase = await clienteServidor();
  const esJefe = rolPrincipal(ctx.roles) === "jefe_admin";
  const [sedesTodas, restantes, historial, umbral] = await Promise.all([
    listarSedes(supabase, ctx.cadena.id),
    restantesHoy(supabase, ctx.cadena.id),
    avisosDelPanel(supabase, ctx.cadena.id),
    umbralDe(supabase, ctx.cadena.id),
  ]);
  const sedes = sedesTodas.filter((s) => s.estado === "activa" && (esJefe || s.editable));
  const pedido = await searchParams;
  const sedePedida = typeof pedido.sede === "string" ? sedes.find((s) => s.id === pedido.sede) : undefined;
  const bajada = !esJefe && sedes.length === 1 && sedes[0] ? t.bajadaSede(sedes[0].nombre) : t.bajada;

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={bajada}>
        <Restan n={restantes} />
      </Cabecera>

      {restantes === 0 ? (
        <EstadoVacio icono="avisos" titulo={t.limiteTitulo} texto={`${t.limiteTexto(AVISOS_POR_DIA)} ${t.limiteAyuda}`} />
      ) : (
        <FormAviso
          key={historial[0]?.id ?? "sin-avisos"}
          slug={slug}
          esJefe={esJefe}
          sedes={sedes.map((s) => ({ id: s.id, nombre: s.nombre }))}
          umbralDias={umbral}
          inicial={{ sedeId: sedePedida?.id ?? null, soloEnRiesgo: pedido.segmento === "riesgo" }}
          nombreDeCadena={ctx.cadena.nombre}
        />
      )}

      <section className="caja">
        <h2>{t.historialTitulo}</h2>
        {historial.length === 0 ? (
          <EstadoVacio icono="avisos" titulo={t.sinHistorialTitulo} texto={t.sinHistorialTexto} />
        ) : (
          <Tabla<AvisoDelPanel>
            titulo={t.historialTitulo}
            filas={historial}
            clave={(a) => a.id}
            columnas={[
              {
                clave: "aviso",
                titulo: t.columnas.aviso,
                celda: (a) => (
                  <span>
                    <b>{a.titulo}</b>
                    <small className="muted"> {fechaHora(a.creado_en)}</small>
                  </span>
                ),
              },
              { clave: "destino", titulo: t.columnas.destino, celda: destinoDe },
              { clave: "autor", titulo: t.columnas.autor, celda: autorDe },
              { clave: "destinatarios", titulo: t.columnas.destinatarios, celda: (a) => numero(a.destinatarios) },
            ]}
          />
        )}
      </section>
    </>
  );
}

export default function PaginaAvisos(props: PageProps<"/panel/[cadena]/avisos">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Avisos {...props} />
    </Suspense>
  );
}
