import { normalizarTexto } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { EstadoVacio, Insignia } from "@/componentes/panel/Base";
import { Cabecera, PersonaCelda } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { estadoDeDieta, listarSocios } from "@/lib/panel/nutricion";
import { diaYMes, haceCuanto } from "@/lib/panel/nutricion-formato";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.nutricion;

const uno = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Los socios que eligieron a quien mira (C-55, mockup 2). */
async function Nutricion({ params, searchParams }: PageProps<"/panel/[cadena]/nutricion">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "nutricion");
  const busqueda = await searchParams;
  const q = uno(busqueda.q);
  const estado = uno(busqueda.estado);
  const socios = await listarSocios(await clienteServidor(), ctx.cadena.id);
  const nombre = (s: (typeof socios)[number]) => [s.nombre, s.apellido].filter(Boolean).join(" ");
  const filtrados = socios.filter(
    (s) => normalizarTexto(nombre(s)).includes(normalizarTexto(q)) && (!estado || estadoDeDieta(s) === estado),
  );
  const hoy = new Date().toISOString().slice(0, 10);
  const c = t.columnas;

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={t.bajada} />
      {socios.length === 0 ? (
        <section className="caja">
          <EstadoVacio
            icono="nutricion"
            titulo={t.vacioTitulo}
            texto={t.vacioTexto(ctx.sedes === "todas" ? "" : ctx.sedes.map((s) => s.nombre).join(", "))}
          />
        </section>
      ) : (
        <>
          <form className="filtros" role="search">
            <div className="busca">
              <input className="control" type="search" name="q" defaultValue={q} aria-label={t.buscar} placeholder={t.buscar} />
            </div>
            <select className="control" name="estado" defaultValue={estado} aria-label={t.estadoDeDieta}>
              <option value="">{t.todas}</option>
              <option value="borrador">{t.estados.borrador}</option>
              <option value="publicada">{t.estados.publicada}</option>
              <option value="sin">{t.estados.sin}</option>
            </select>
            <button type="submit" className="btn btn-secundario">
              {t.filtrar}
            </button>
          </form>
          <section className="caja">
            {filtrados.length === 0 ? (
              <p className="sm muted">{t.sinCoincidencias}</p>
            ) : (
              <table className="tabla">
                <caption className="solo-lector">{t.titulo}</caption>
                <thead>
                  <tr>
                    <th scope="col">{c.socio}</th>
                    <th scope="col">{c.dieta}</th>
                    <th scope="col">{c.registro}</th>
                    <th scope="col" className="der">
                      <span className="solo-lector">{textos.panel.comun.acciones}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.map((s) => {
                    const e = estadoDeDieta(s);
                    return (
                      <tr key={s.socio_id}>
                        <td data-l={c.socio}>
                          <PersonaCelda nombre={nombre(s)} />
                        </td>
                        <td data-l={c.dieta}>
                          <Insignia tipo={e === "borrador" ? "aviso" : e === "publicada" ? "ok" : "neutra"}>
                            {e === "publicada" ? t.publicadaEl(diaYMes(s.publicada_en ?? "")) : t.estados[e]}
                          </Insignia>
                        </td>
                        <td data-l={c.registro}>{haceCuanto(s.ultimo_registro, hoy)}</td>
                        <td className="der">
                          <Link className="btn btn-secundario btn-chico" href={`/panel/${slug}/nutricion/${s.socio_id}`} aria-label={t.abrirA(nombre(s))}>
                            {t.abrir}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </>
  );
}

export default function PaginaNutricion(props: PageProps<"/panel/[cadena]/nutricion">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Nutricion {...props} />
    </Suspense>
  );
}
