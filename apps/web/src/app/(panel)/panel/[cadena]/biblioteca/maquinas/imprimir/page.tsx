import { tokensClaro } from "@app/ui-tokens";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Suspense } from "react";
import { BotonImprimir } from "@/componentes/panel/Biblioteca";
import { Volver } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { codigoLegible, listarMaquinas, moduloDeMaquinas, urlDeBiblioteca, urlDeMaquina } from "@/lib/panel/biblioteca";
import { exigirSeccion } from "@/lib/panel/guardas";
import { listarSedes } from "@/lib/panel/sedes";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { urlDelSitio } from "@/lib/mails-config";
import { qrSvg } from "@/lib/plataforma/qr";
import { clienteServidor } from "@/lib/supabase/servidor";
import { z } from "zod";

const t = textos.panel.biblioteca.hoja;
// La hoja es papel: siempre los colores del tema claro, como el QR (`lib/plataforma/qr`).
const PAPEL = {
  "--hoja-papel": tokensClaro.colorSurface,
  "--hoja-tinta": tokensClaro.colorText,
  "--hoja-tenue": tokensClaro.colorTextMuted,
  "--hoja-corte": tokensClaro.colorBorderStrong,
} as CSSProperties;
const POR_HOJA = 6;
const UUID = z.uuid();
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Hoja A4 con las etiquetas QR de una sede o de una máquina (C-38, mockup 5, design D4). En pantalla se
 * ve con el marco del panel; al imprimir queda solo la hoja (`@media print` en panel.css).
 */
async function Hoja({ params, searchParams }: PageProps<"/panel/[cadena]/biblioteca/maquinas/imprimir">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "biblioteca");
  const supabase = await clienteServidor();
  if (!(await moduloDeMaquinas(supabase, ctx.cadena.id))) notFound();

  const p = await searchParams;
  const sedeId = UUID.safeParse(uno(p.sede)).success ? uno(p.sede) : null;
  const maquinaId = UUID.safeParse(uno(p.maquina)).success ? uno(p.maquina) : null;
  if (!sedeId && !maquinaId) notFound();

  const gestiona = (await listarSedes(supabase, ctx.cadena.id)).filter((s) => s.editable && s.estado === "activa").map((s) => s.id);
  const maquinas = await listarMaquinas(supabase, ctx.cadena.id, ctx.sedes === "todas" ? "todas" : gestiona, { sedeId, maquinaId });
  const sitio = urlDelSitio(process.env);
  const etiquetas = await Promise.all(maquinas.map(async (m) => ({ ...m, qr: await qrSvg(urlDeMaquina(sitio, m.codigo)) })));
  const hojas = Array.from({ length: Math.ceil(etiquetas.length / POR_HOJA) }, (_, i) => etiquetas.slice(i * POR_HOJA, (i + 1) * POR_HOJA));
  const sede = maquinas[0]?.sedeNombre ?? "";
  const titulo = maquinaId ? t.tituloMaquina(maquinas[0]?.nombre ?? "") : t.tituloSede(sede);

  return (
    <>
      <Volver href={urlDeBiblioteca(slug, { vista: "maquinas" })} texto={t.volver} />
      <div className="hoja-barra">
        <div>
          <h1>{titulo}</h1>
          <p className="muted">{etiquetas.length > 0 ? t.bajada(etiquetas.length) : t.vacia}</p>
        </div>
        {etiquetas.length > 0 ? <BotonImprimir>{t.imprimir}</BotonImprimir> : null}
      </div>
      {hojas.map((hoja, i) => (
        <div key={i} className="hoja" aria-label={t.hoja} style={PAPEL}>
          {hoja.map((m) => (
            <div key={m.id} className="etiqueta-qr">
              {/* SVG que genera `qrcode` en el servidor a partir del código de la máquina. */}
              <div className="qr-img" dangerouslySetInnerHTML={{ __html: m.qr }} />
              <b>{m.nombre}</b>
              <small>{[m.sedeNombre, m.ubicacion].filter(Boolean).join(" · ")}</small>
              <span className="codigo">{codigoLegible(m.codigo)}</span>
              <small>{t.escanea(ctx.cadena.nombre)}</small>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

export default function PaginaHoja(props: PageProps<"/panel/[cadena]/biblioteca/maquinas/imprimir">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Hoja {...props} />
    </Suspense>
  );
}
