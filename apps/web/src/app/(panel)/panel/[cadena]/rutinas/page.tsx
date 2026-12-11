import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { desactivarAsignacionAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { EstadoVacio, Insignia, Tabla } from "@/componentes/panel/Base";
import { Dialogo, FormDialogo } from "@/componentes/panel/Dialogo";
import { Filtros } from "@/componentes/panel/Filtros";
import { Icono } from "@/componentes/panel/Icono";
import { CabeceraDeRutinas, TarjetaRutina, urlDePestana } from "@/componentes/panel/Rutinas";
import { textos } from "@/i18n/es-AR";
import type { ContextoOk } from "@/lib/panel/accion";
import { exigirSeccion } from "@/lib/panel/guardas";
import {
  accionesDeRutina,
  asignacionesDeLaCadena,
  coincide,
  iniciales,
  listarRutinas,
  misAsignaciones,
  pestanasDeRutinas,
  rutinasDePestana,
  PESTANAS_DE_RUTINAS,
  type AsignacionPropia,
  type PestanaDeRutinas,
  type RutinaDelPanel,
} from "@/lib/panel/rutinas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { fechaCorta } from "@/lib/plataforma/formato";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.rutinas;
const ta = t.asignaciones;
const tc = textos.panel.comun;

type Parametros = Readonly<Record<string, string | string[] | undefined>>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const FILTROS_TIPO = ["todas", "plantillas", "para-asignar"] as const;
type FiltroTipo = (typeof FILTROS_TIPO)[number];
const ESTADOS = ["activas", "inactivas", "todas"] as const;
type FiltroEstado = (typeof ESTADOS)[number];
const de = <T extends string>(lista: readonly T[], v: string, porDefecto: T): T => ((lista as readonly string[]).includes(v) ? (v as T) : porDefecto);

/** Enlaces de filtro excluyentes (Todas / Plantillas / Para asignar), que guardan el filtro en la URL. */
function FiltroEnlaces<T extends string>(props: { etiqueta: string; actual: T; opciones: readonly { id: T; texto: string; href: string }[] }) {
  return (
    <nav className="filtro-enlaces" aria-label={props.etiqueta}>
      {props.opciones.map((o) => (
        <Link key={o.id} href={o.href} aria-current={o.id === props.actual ? "true" : undefined}>
          {o.texto}
        </Link>
      ))}
    </nav>
  );
}

// Rutinas (mockups 1 y 2) ------------------------------------------------------------------

function VistaRutinas(props: { ctx: ContextoOk; uid: string; pestana: PestanaDeRutinas; rutinas: RutinaDelPanel[]; q: string; tipo: FiltroTipo }) {
  const { ctx, pestana } = props;
  const slug = ctx.cadena.slug;
  const filtradas = props.rutinas.filter(
    (r) =>
      coincide(r.nombre, props.q) &&
      (pestana !== "mias" || props.tipo === "todas" || (props.tipo === "plantillas" ? r.tipo === "plantilla_entrenador" : r.tipo === "para_asignar")),
  );
  const vacia = props.q || props.tipo !== "todas" ? t.vacia.busqueda : t.vacia[pestana === "mias" || pestana === "gimnasio" || pestana === "generales" || pestana === "otros" ? pestana : "mias"];
  return (
    <section>
      <div className="filtros">
        {pestana === "mias" ? (
          <FiltroEnlaces
            etiqueta={t.filtroTipo}
            actual={props.tipo}
            opciones={[
              { id: "todas", texto: t.filtros.todas, href: urlDePestana(slug, "mias", props.q ? { q: props.q } : {}) },
              { id: "plantillas", texto: t.filtros.plantillas, href: urlDePestana(slug, "mias", { tipo: "plantillas", ...(props.q ? { q: props.q } : {}) }) },
              { id: "para-asignar", texto: t.filtros.paraAsignar, href: urlDePestana(slug, "mias", { tipo: "para-asignar", ...(props.q ? { q: props.q } : {}) }) },
            ]}
          />
        ) : null}
        <Filtros
          accion={`/panel/${slug}/rutinas`}
          ocultos={{ pestana, ...(props.tipo !== "todas" ? { tipo: props.tipo } : {}) }}
          busqueda={{ nombre: "q", valor: props.q, placeholder: t.buscar, etiqueta: t.buscar }}
        />
      </div>
      {filtradas.length === 0 ? (
        <EstadoVacio icono={props.q ? "lupa" : "rutinas"} titulo={vacia.titulo} texto={vacia.texto} />
      ) : (
        <div className="grilla-rutinas">
          {filtradas.map((r) => (
            <TarjetaRutina key={r.id} slug={slug} r={r} roles={ctx.roles} uid={props.uid} acciones={accionesDeRutina(r, ctx.roles, props.uid)} />
          ))}
        </div>
      )}
      {pestana === "gimnasio" ? (
        <div className="nota nota-info aviso-pie">
          <Icono nombre="info" />
          <div>{t.avisoGimnasio}</div>
        </div>
      ) : null}
    </section>
  );
}

// Mis asignaciones (mockup 7) ---------------------------------------------------------------

function Desactivar({ slug, a }: { slug: string; a: AsignacionPropia }) {
  const socio = a.socioNombre ?? ta.socioSinNombre;
  return (
    <Dialogo claseBoton="btn btn-fantasma btn-chico" boton={ta.desactivar} etiquetaBoton={ta.desactivarEtiqueta(socio)} titulo={ta.desactivarTitulo}>
      <FormDialogo accion={desactivarAsignacionAccion} ocultos={{ cadena: slug, asignacionId: a.asignacionId }} enviar={ta.desactivar} enviando={tc.guardando} peligro>
        <p>{ta.desactivarTexto(socio, a.rutinaNombre)}</p>
        <p className="sm muted">{ta.desactivarNota}</p>
      </FormDialogo>
    </Dialogo>
  );
}

function VistaMisAsignaciones(props: { slug: string; asignaciones: AsignacionPropia[]; q: string; estado: FiltroEstado }) {
  const { slug } = props;
  const filas = props.asignaciones.filter(
    (a) => (props.estado === "todas" || a.activa === (props.estado === "activas")) && coincide([a.socioNombre ?? "", a.rutinaNombre], props.q),
  );
  const href = (estado: FiltroEstado) => urlDePestana(slug, "mis-asignaciones", { ...(estado !== "activas" ? { estado } : {}), ...(props.q ? { q: props.q } : {}) });
  return (
    <section>
      <div className="filtros">
        <FiltroEnlaces
          etiqueta={ta.estado}
          actual={props.estado}
          opciones={ESTADOS.map((e) => ({ id: e, texto: ta.estados[e], href: href(e) }))}
        />
        <Filtros
          accion={`/panel/${slug}/rutinas`}
          ocultos={{ pestana: "mis-asignaciones", ...(props.estado !== "activas" ? { estado: props.estado } : {}) }}
          busqueda={{ nombre: "q", valor: props.q, placeholder: ta.buscar, etiqueta: ta.buscar }}
        />
      </div>
      {filas.length === 0 ? (
        <EstadoVacio icono={props.q ? "lupa" : "asignar"} titulo={ta.vaciaTitulo} texto={props.q ? t.vacia.busqueda.texto : ta.vaciaPropia} />
      ) : (
        <div className="caja caja-tabla">
          <Tabla
            titulo={t.pestanas["mis-asignaciones"]}
            filas={filas}
            clave={(a) => a.asignacionId}
            columnas={[
              {
                clave: "socio",
                titulo: ta.socio,
                celda: (a) => {
                  const nombre = a.socioNombre ?? ta.socioSinNombre;
                  return (
                    <span className="socio-celda">
                      <span className="avatar" aria-hidden="true">
                        {iniciales(nombre)}
                      </span>
                      <b>{nombre}</b>
                    </span>
                  );
                },
              },
              {
                clave: "rutina",
                titulo: ta.rutina,
                celda: (a) => (a.activa ? <Link className="enlace-discreto" href={`/panel/${slug}/rutinas/${a.rutinaId}`}>{a.rutinaNombre}</Link> : a.rutinaNombre),
              },
              { clave: "asignada", titulo: ta.asignada, celda: (a) => <span className="num">{fechaCorta(a.asignadaEn)}</span> },
              {
                clave: "estado",
                titulo: ta.estado,
                celda: (a) =>
                  a.activa ? <Insignia tipo="ok">{ta.activa}</Insignia> : <Insignia tipo="neutra">{ta.inactivaDesde(fechaCorta(a.desactivadaEn ?? a.asignadaEn))}</Insignia>,
              },
              { clave: "acciones", titulo: tc.acciones, acciones: true, celda: (a) => (a.activa ? <Desactivar slug={slug} a={a} /> : null) },
            ]}
          />
        </div>
      )}
    </section>
  );
}

// Página ---------------------------------------------------------------------------------

/** Rutinas (mockups 1, 2 y 7, design D5): pestañas según el rol. Asignaciones de la cadena va en su propia ruta. */
async function Rutinas({ params, searchParams }: PageProps<"/panel/[cadena]/rutinas">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "rutinas");
  const p: Parametros = await searchParams;
  const pestanas = pestanasDeRutinas(ctx.roles);
  const pedida = de<PestanaDeRutinas | "">(PESTANAS_DE_RUTINAS, uno(p.pestana), "");
  const pestana = pedida && pestanas.includes(pedida) ? pedida : (pestanas[0] ?? "gimnasio");
  if (pestana === "asignaciones") redirect(urlDePestana(slug, "asignaciones"));

  const supabase = await clienteServidor();
  const uid = ctx.persona.id;
  const entrenador = ctx.roles.includes("entrenador");
  const admin = pestanas.includes("asignaciones");
  const [rutinas, asignaciones, deLaCadena] = await Promise.all([
    listarRutinas(supabase, ctx.cadena.id),
    entrenador ? misAsignaciones(supabase, ctx.cadena.id) : Promise.resolve([]),
    admin ? asignacionesDeLaCadena(supabase, ctx.cadena.id, {}) : Promise.resolve([]),
  ]);

  const cuentas: Partial<Record<PestanaDeRutinas, number>> = {
    mias: rutinasDePestana(rutinas, "mias", uid).length,
    gimnasio: rutinasDePestana(rutinas, "gimnasio", uid).length,
    generales: rutinasDePestana(rutinas, "generales", uid).length,
    otros: rutinasDePestana(rutinas, "otros", uid).length,
    "mis-asignaciones": asignaciones.filter((a) => a.activa).length,
    asignaciones: deLaCadena.length,
  };
  const q = uno(p.q).trim().slice(0, 100);

  return (
    <>
      <CabeceraDeRutinas slug={slug} roles={ctx.roles} pestanas={pestanas} actual={pestana} cuentas={cuentas} />
      {pestana === "mis-asignaciones" ? (
        <VistaMisAsignaciones slug={slug} asignaciones={asignaciones} q={q} estado={de(ESTADOS, uno(p.estado), "activas")} />
      ) : (
        <VistaRutinas ctx={ctx} uid={uid} pestana={pestana} rutinas={rutinasDePestana(rutinas, pestana, uid)} q={q} tipo={de(FILTROS_TIPO, uno(p.tipo), "todas")} />
      )}
    </>
  );
}

export default function PaginaRutinas(props: PageProps<"/panel/[cadena]/rutinas">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Rutinas {...props} />
    </Suspense>
  );
}
