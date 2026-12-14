import Link from "next/link";
import { Suspense } from "react";
import {
  darDeBajaAccion,
  reenviarInvitacionAccion,
  revocarInvitacionAccion,
  volverAInvitarAccion,
} from "@/app/(panel)/panel/[cadena]/acciones";
import { EstadoVacio, Insignia, Nota, type TipoInsignia } from "@/componentes/panel/Base";
import { AutorizacionDelTutor, AutorizarMenor } from "@/componentes/panel/AutorizarMenor";
import { BotonAccion, BotonCopiar, Dialogo, FormDialogo } from "@/componentes/panel/Dialogo";
import { Filtros } from "@/componentes/panel/Filtros";
import { Icono } from "@/componentes/panel/Icono";
import { InvitarSocio } from "@/componentes/panel/InvitarSocio";
import { Mostrador } from "@/componentes/panel/Mostrador";
import { Cabecera, ChipsDeSede, Paginacion, PersonaCelda, Pestanas } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { lotes as listarLotes, urlDeInvitacion, type Supabase } from "@/lib/invitaciones/nucleo";
import type { ContextoOk } from "@/lib/panel/accion";
import { exigirSeccion } from "@/lib/panel/guardas";
import { listarSedes } from "@/lib/panel/sedes";
import { rolPrincipal } from "@/lib/panel/secciones";
import { autorizacionesPorTutor } from "@/lib/panel/tutor";
import { contextoDelPanel } from "@/lib/panel/servidor";
import {
  POR_PAGINA,
  filtrosDeSocios,
  invitacionesPendientes,
  listarSocios,
  sociosDelEntrenador,
  urlDeSocios,
  type EstadoDeInvitacion,
  type FiltrosDeSocios,
  type SedeChica,
} from "@/lib/panel/socios";
import { urlDelSitio } from "@/lib/mails-config";
import { fechaCorta, minutosParaReenviar } from "@/lib/plataforma/formato";
import { clienteServidor } from "@/lib/supabase/servidor";
import { rutaDeFicha } from "@/componentes/panel/Seguimiento";
import { haceCuanto } from "@/lib/panel/formato-seguimiento";
import { iniciales, ZONA_POR_DEFECTO } from "@/lib/panel/seguimiento";

const t = textos.panel.socios;
const tc = textos.panel.comun;

type Parametros = Record<string, string | string[] | undefined>;

interface Base {
  ctx: ContextoOk;
  supabase: Supabase;
  slug: string;
  /** Sedes activas donde puede invitar: todas para el jefe, las suyas para el admin. */
  gestionables: SedeChica[];
}

const nombresDeSedes = (ctx: ContextoOk) => (ctx.sedes === "todas" ? [] : ctx.sedes.map((s) => s.nombre));

// Socios (mockups 1, 2, 5 y 14) -------------------------------------------------

async function VistaSocios({ b, f }: { b: Base; f: FiltrosDeSocios }) {
  const { filas, total } = await listarSocios(b.supabase, b.ctx.cadena.id, f);
  const conTutor = await autorizacionesPorTutor(b.supabase, b.ctx.cadena.id, filas.map((s) => s.usuarioId));
  const tt = t.tutor;
  const sedeFiltro = f.sedeId ? (b.gestionables.find((s) => s.id === f.sedeId)?.nombre ?? null) : null;
  const filtros = (
    <Filtros
      accion={`/panel/${b.slug}/socios`}
      busqueda={{ nombre: "q", valor: f.busqueda, placeholder: t.buscar, etiqueta: tc.buscar }}
      selectores={[
        {
          nombre: "sede",
          etiqueta: t.filtroSede,
          valor: f.sedeId ?? "",
          opciones: [{ valor: "", texto: t.todasTusSedes }, ...b.gestionables.map((s) => ({ valor: s.id, texto: s.nombre }))],
        },
        {
          nombre: "estado",
          etiqueta: t.filtroEstado,
          valor: f.estado,
          opciones: (["activa", "baja", "todos"] as const).map((e) => ({ valor: e, texto: t.estados[e] })),
        },
      ]}
    />
  );

  if (total === 0 && !f.busqueda && f.estado === "activa") {
    return (
      <section className="caja">
        {filtros}
        <EstadoVacio
          icono="socios"
          titulo={t.vacioTitulo(sedeFiltro)}
          texto={t.vacioTexto}
          accion={
            <div className="grupo-botones centrado">
              <InvitarSocio cadena={b.slug} nombreApp={b.ctx.cadena.nombre} sedes={b.gestionables} />
              <Link className="btn btn-secundario" href={`/panel/${b.slug}/socios/alta`}>
                <Icono nombre="subir" />
                {t.altaMasiva}
              </Link>
              <Link className="btn btn-secundario" href={urlDeSocios(b.slug, { vista: "mostrador" })}>
                <Icono nombre="qr" />
                {t.vistas.mostrador}
              </Link>
            </div>
          }
        />
      </section>
    );
  }

  const desde = (f.pagina - 1) * POR_PAGINA;
  const texto = f.busqueda ? t.resultados(total, f.busqueda) : t.rango(total === 0 ? 0 : desde + 1, desde + filas.length, total);
  const pagina = (n: number) => urlDeSocios(b.slug, { ...f, pagina: n });

  return (
    <section className="caja">
      {filtros}
      {filas.length === 0 ? (
        <p className="sm muted">{t.sinResultados}</p>
      ) : (
        <table className="tabla">
          <caption className="solo-lector">{t.titulo}</caption>
          <thead>
            <tr>
              <th scope="col">{t.columnas.socio}</th>
              <th scope="col">{t.columnas.sedes}</th>
              <th scope="col">{t.columnas.estado}</th>
              <th scope="col" className="ocultar-movil">
                {t.columnas.altaBaja}
              </th>
              <th scope="col" className="der">
                <span className="solo-lector">{tc.acciones}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((s) => {
              const baja = s.estado === "baja";
              const autorizacion = baja ? undefined : conTutor.get(s.usuarioId);
              return (
                <tr key={s.membresiaId} className={baja ? "de-baja" : undefined}>
                  <td data-etiqueta={t.columnas.socio}>
                    <PersonaCelda nombre={s.nombre} detalle={s.email} />
                  </td>
                  <td data-etiqueta={t.columnas.sedes}>
                    <ChipsDeSede sedes={s.sedes.map((x) => x.nombre)} />
                  </td>
                  <td data-etiqueta={t.columnas.estado}>
                    {baja ? <Insignia tipo="neutra">{t.deBaja}</Insignia> : <Insignia tipo="ok">{t.activo}</Insignia>}
                  </td>
                  <td data-etiqueta={baja ? t.columnas.baja : t.columnas.alta} className="num ocultar-movil">
                    {fechaCorta(baja && s.bajaEn ? s.bajaEn : s.altaEn)}
                  </td>
                  <td className="der">
                    <span className="acciones-fila">
                      {autorizacion ? (
                        <AutorizacionDelTutor
                          cadena={b.slug}
                          usuarioId={s.usuarioId}
                          nombre={s.nombre}
                          datos={{
                            tutor: autorizacion.tutor,
                            vinculo: textos.tutor.vinculos[autorizacion.vinculo].toLocaleLowerCase("es-AR"),
                            como: autorizacion.via === "email" ? tt.porEmail : tt.enRecepcion(autorizacion.sede),
                            desde: fechaCorta(autorizacion.otorgadaEn),
                          }}
                        />
                      ) : null}
                      {baja ? (
                        <BotonAccion
                          accion={volverAInvitarAccion}
                          ocultos={{ cadena: b.slug, nombre: s.nombre, email: s.email, sedeId: s.sedes[0]?.id ?? b.gestionables[0]?.id ?? "" }}
                        >
                          <Icono nombre="reenviar" />
                          {t.volverAInvitar}
                        </BotonAccion>
                      ) : (
                        <Dialogo claseBoton="btn btn-fantasma btn-chico" boton={t.darDeBaja} titulo={t.baja.titulo(s.nombre)}>
                          <FormDialogo
                            accion={darDeBajaAccion}
                            ocultos={{ cadena: b.slug, membresiaId: s.membresiaId }}
                            enviar={t.darDeBaja}
                            enviando={tc.guardando}
                            peligro
                          >
                            <ul className="lista-puntos">
                              <li>{t.baja.punto1(b.ctx.cadena.nombre)}</li>
                              <li>{t.baja.punto2}</li>
                              <li>
                                <b>{t.baja.punto3Fuerte}</b>
                                {t.baja.punto3}
                              </li>
                              <li>{t.baja.punto4}</li>
                            </ul>
                          </FormDialogo>
                        </Dialogo>
                      )}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <Paginacion
        texto={texto}
        anterior={f.pagina > 1 ? pagina(f.pagina - 1) : null}
        siguiente={desde + filas.length < total ? pagina(f.pagina + 1) : null}
      />
    </section>
  );
}

// Invitaciones (mockup 6) ------------------------------------------------------

const INSIGNIA: Record<EstadoDeInvitacion, TipoInsignia> = { pendiente: "aviso", sin_enviar: "aviso", error_envio: "error", vencida: "neutra" };

async function VistaInvitaciones({ b }: { b: Base }) {
  const invitaciones = await invitacionesPendientes(b.supabase, b.ctx.cadena.id);
  const ti = t.invitaciones;
  const c = ti.columnas;
  const sitio = urlDelSitio(process.env);
  return (
    <section className="caja">
      <div className="caja-cab">
        <p className="sm muted">{ti.bajada}</p>
      </div>
      {invitaciones.length === 0 ? (
        <EstadoVacio icono="mail" titulo={ti.vacioTitulo} texto={ti.vacioTexto} />
      ) : (
        <table className="tabla">
          <caption className="solo-lector">{t.vistas.invitaciones}</caption>
          <thead>
            <tr>
              <th scope="col">{c.para}</th>
              <th scope="col">{c.sede}</th>
              <th scope="col">{c.estado}</th>
              <th scope="col" className="ocultar-movil">
                {c.origen}
              </th>
              <th scope="col" className="ocultar-movil">
                {c.ultimoEnvio}
              </th>
              <th scope="col" className="der">
                <span className="solo-lector">{tc.acciones}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {invitaciones.map((i) => {
              const espera = i.estado === "pendiente" && i.email ? minutosParaReenviar(i.ultimoEnvio) : 0;
              const origen = i.origen.tipo === "lote" ? ti.origen.lote(i.origen.archivo) : ti.origen[i.origen.tipo];
              return (
                <tr key={i.id}>
                  <td data-etiqueta={c.para}>
                    {i.email ? (
                      <PersonaCelda nombre={i.nombre ?? i.email} detalle={i.nombre ? i.email : null} />
                    ) : (
                      <PersonaCelda nombre={ti.enlaceDeUnUso} detalle={ti.codigo(i.codigo)} />
                    )}
                  </td>
                  <td data-etiqueta={c.sede}>{i.sede}</td>
                  <td data-etiqueta={c.estado}>
                    <Insignia tipo={INSIGNIA[i.estado]}>{ti.estados[i.estado]}</Insignia>
                  </td>
                  <td data-etiqueta={c.origen} className="ocultar-movil sm muted">
                    {origen}
                  </td>
                  <td data-etiqueta={c.ultimoEnvio} className="ocultar-movil sm">
                    {i.ultimoEnvio ? fechaCorta(i.ultimoEnvio) : ti.nunca}
                  </td>
                  <td className="der">
                    <span className="acciones-fila">
                      {i.email ? (
                        <BotonAccion accion={reenviarInvitacionAccion} ocultos={{ cadena: b.slug, id: i.id }} disabled={espera > 0}>
                          <Icono nombre="reenviar" />
                          {espera > 0 ? ti.reenviarEn(espera) : ti.reenviar}
                        </BotonAccion>
                      ) : i.estado !== "vencida" ? (
                        <BotonCopiar texto={urlDeInvitacion(sitio, i.codigo)}>{ti.copiar}</BotonCopiar>
                      ) : null}
                      <BotonAccion
                        accion={revocarInvitacionAccion}
                        ocultos={{ cadena: b.slug, id: i.id }}
                        className="btn btn-fantasma btn-chico"
                        confirmar={ti.revocarConfirmar}
                      >
                        {ti.revocar}
                      </BotonAccion>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

// Altas masivas (mockup 7) -----------------------------------------------------

async function VistaLotes({ b }: { b: Base }) {
  const lotes = await listarLotes(b.supabase, b.ctx.cadena.id);
  const tl = t.lotes;
  return (
    <section className="caja">
      <div className="caja-cab">
        <div>
          <h2>{tl.titulo}</h2>
          <p className="sm muted">{tl.bajada}</p>
        </div>
        <Link className="btn btn-primario btn-chico" href={`/panel/${b.slug}/socios/alta`}>
          <Icono nombre="subir" />
          {tl.nueva}
        </Link>
      </div>
      {lotes.length === 0 ? (
        <EstadoVacio icono="subir" titulo={tl.vacioTitulo} texto={tl.vacioTexto} />
      ) : (
        lotes.map((l) => {
          const pct = l.invitadas === 0 ? 0 : Math.round((l.sumadas / l.invitadas) * 100);
          return (
            <div key={l.id} className="lote">
              <div>
                <b>{l.nombre_archivo}</b>
                <p className="xs muted">{tl.quien(l.creado_por ?? "—", fechaCorta(l.creado_en))}</p>
              </div>
              <div>
                <span className="sm num">{tl.sumadas(l.sumadas, l.invitadas)}</span>
                <div className="barra-avance" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <span style={{ width: `${pct}%` }} />
                </div>
              </div>
              <Link className="btn btn-secundario btn-chico" href={`/panel/${b.slug}/socios/lotes/${l.id}`}>
                {tl.verAvance}
              </Link>
            </div>
          );
        })
      )}
    </section>
  );
}

// Entrenador: solo lectura (mockup 13) ----------------------------------------

async function VistaEntrenador({ ctx, supabase, slug, busqueda }: { ctx: ContextoOk; supabase: Supabase; slug: string; busqueda: string }) {
  const te = t.entrenador;
  const filas = await sociosDelEntrenador(supabase, ctx.cadena.id, busqueda);
  const nombresDeSede = new Map((ctx.sedes === "todas" ? await listarSedes(supabase, ctx.cadena.id) : ctx.sedes).map((s) => [s.id, s.nombre]));
  const ahora = new Date();
  const zona = (await supabase.from("gimnasio").select("zona_horaria").eq("id", ctx.cadena.id).maybeSingle()).data?.zona_horaria ?? ZONA_POR_DEFECTO;
  return (
    <>
      <Cabecera titulo={t.titulo} bajada={te.bajada(nombresDeSedes(ctx).join(", ") || ctx.cadena.nombre)} />
      <div className="abajo">
        <Nota titulo={te.avisoTitulo}>{te.avisoTexto}</Nota>
      </div>
      <section className="caja">
        <Filtros accion={`/panel/${slug}/socios`} busqueda={{ nombre: "q", valor: busqueda, placeholder: te.buscar, etiqueta: tc.buscar }} />
        {filas.length === 0 ? (
          <EstadoVacio icono="socios" titulo={te.vacioTitulo} texto={te.vacioTexto} />
        ) : (
          <table className="tabla">
            <caption className="solo-lector">{t.titulo}</caption>
            <thead>
              <tr>
                <th scope="col">{te.columnas.socio}</th>
                <th scope="col" className="ocultar-movil">
                  {te.columnas.sedes}
                </th>
                <th scope="col">{te.columnas.ultimo}</th>
                <th scope="col" className="der ocultar-movil">
                  {te.columnas.cuatroSemanas}
                </th>
              </tr>
            </thead>
            <tbody>
              {filas.map((s) => (
                <tr key={s.usuarioId} className="seg-fila-enlace">
                  <td data-etiqueta={te.columnas.socio}>
                    <Link className="seg-enlace-fila quien" href={rutaDeFicha(slug, s.usuarioId)} aria-label={te.abrirFicha(s.nombre)}>
                      <span className="avatar" aria-hidden="true">
                        {iniciales(s.nombre)}
                      </span>
                      <b>{s.nombre}</b>
                    </Link>
                  </td>
                  <td data-etiqueta={te.columnas.sedes} className="ocultar-movil">
                    <ChipsDeSede sedes={s.sedes.map((id) => nombresDeSede.get(id)).filter((n): n is string => !!n)} />
                  </td>
                  <td data-etiqueta={te.columnas.ultimo} className={s.ultimoEntrenamiento ? undefined : "muted"}>
                    {s.ultimoEntrenamiento ? haceCuanto(s.ultimoEntrenamiento, ahora, zona) : te.sinVisibles}
                  </td>
                  <td data-etiqueta={te.columnas.cuatroSemanas} className="der num ocultar-movil">
                    {s.entrenamientos4Semanas > 0 ? te.entrenamientos(s.entrenamientos4Semanas) : <span className="muted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {filas.length > 0 ? (
          <div className="pie-tabla">
            <span className="sm muted">{te.cantidad(filas.length)}</span>
            <span className="xs muted">{te.orden}</span>
          </div>
        ) : null}
      </section>
    </>
  );
}

// Página -----------------------------------------------------------------------

async function Socios({ params, searchParams }: { params: Promise<{ cadena: string }>; searchParams: Promise<Parametros> }) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "socios");
  const supabase = await clienteServidor();
  const f = filtrosDeSocios(await searchParams);

  if (rolPrincipal(ctx.roles) === "entrenador") {
    return <VistaEntrenador ctx={ctx} supabase={supabase} slug={slug} busqueda={f.busqueda} />;
  }

  const [sedes, pendientes] = await Promise.all([listarSedes(supabase, ctx.cadena.id), invitacionesPendientes(supabase, ctx.cadena.id)]);
  const gestionables = sedes.filter((s) => s.editable && s.estado === "activa").map((s) => ({ id: s.id, nombre: s.nombre }));
  const b: Base = { ctx, supabase, slug, gestionables };
  const bajada = ctx.sedes === "todas" ? t.bajadaJefe : t.bajadaAdmin(gestionables.map((s) => s.nombre).join(", "));

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={bajada}>
        <div className="grupo-botones">
          <AutorizarMenor cadena={slug} />
          <Link className="btn btn-secundario" href={`/panel/${slug}/socios/alta`}>
            <Icono nombre="subir" />
            {t.altaMasiva}
          </Link>
          <InvitarSocio cadena={slug} nombreApp={ctx.cadena.nombre} sedes={gestionables} />
        </div>
      </Cabecera>
      <Pestanas
        etiqueta={t.vistasEtiqueta}
        actual={f.vista}
        items={(["socios", "invitaciones", "lotes", "mostrador"] as const).map((v) => ({
          id: v,
          texto: t.vistas[v],
          href: urlDeSocios(slug, { vista: v }),
          cuenta: v === "invitaciones" ? pendientes.filter((i) => i.estado !== "vencida").length : null,
        }))}
      />
      {f.vista === "socios" ? <VistaSocios b={b} f={f} /> : null}
      {f.vista === "invitaciones" ? <VistaInvitaciones b={b} /> : null}
      {f.vista === "lotes" ? <VistaLotes b={b} /> : null}
      {f.vista === "mostrador" ? <Mostrador cadena={slug} nombreApp={ctx.cadena.nombre} sedes={gestionables} /> : null}
    </>
  );
}

export default function PaginaSocios({ params, searchParams }: PageProps<"/panel/[cadena]/socios">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Socios params={params} searchParams={searchParams} />
    </Suspense>
  );
}
