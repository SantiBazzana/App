import { etiquetas, EQUIPAMIENTOS, MUSCULOS, TIPOS_EJERCICIO, type Musculo } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import {
  borrarEjercicioAccion,
  borrarMaquinaAccion,
  guardarEjercicioAccion,
  guardarMaquinaAccion,
} from "@/app/(panel)/panel/[cadena]/acciones";
import { EstadoVacio, Tabla } from "@/componentes/panel/Base";
import { CamposMusculos, EjerciciosDeMaquina, FotoDeMaquina } from "@/componentes/panel/Biblioteca";
import { Dialogo, FormDialogo } from "@/componentes/panel/Dialogo";
import { Filtros } from "@/componentes/panel/Filtros";
import { Icono } from "@/componentes/panel/Icono";
import { Cabecera, Paginacion, Pestanas } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import type { ContextoOk } from "@/lib/panel/accion";
import {
  EJERCICIOS_POR_PAGINA,
  codigoLegible,
  contarEjercicios,
  filtrosDeBiblioteca,
  listarEjercicios,
  listarMaquinas,
  moduloDeMaquinas,
  urlDeBiblioteca,
  type EjercicioDelGimnasio,
  type FiltrosDeBiblioteca,
  type MaquinaDelPanel,
} from "@/lib/panel/biblioteca";
import { exigirSeccion } from "@/lib/panel/guardas";
import { listarSedes } from "@/lib/panel/sedes";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.biblioteca;
const tc = textos.panel.comun;
type Supabase = Awaited<ReturnType<typeof clienteServidor>>;
interface SedeChica {
  id: string;
  nombre: string;
}

const inicialDe = (m: Musculo) => Array.from(etiquetas.musculo[m])[0]?.toLocaleUpperCase("es-AR") ?? "?";
const musculosDe = (e: EjercicioDelGimnasio) => [e.musculoPrimario, ...e.musculosSecundarios].map((m) => etiquetas.musculo[m]).join(" · ");

// Ejercicios (mockups 1–2, design D2) ------------------------------------------------

function FormEjercicio({ slug, e }: { slug: string; e: EjercicioDelGimnasio | null }) {
  const id = `ej-${e?.id ?? "nuevo"}`;
  const te = t.ejercicio;
  return (
    <FormDialogo accion={guardarEjercicioAccion} ocultos={{ cadena: slug, ejercicioId: e?.id ?? "" }} enviar={te.guardar} enviando={tc.guardando}>
      <div className="campo-p">
        <label htmlFor={`${id}-nombre`}>{te.nombre}</label>
        <input id={`${id}-nombre`} className="control" name="nombre" defaultValue={e?.nombre ?? ""} maxLength={80} required />
      </div>
      <div className="grilla-2">
        <div className="campo-p">
          <label htmlFor={`${id}-equipamiento`}>{te.equipamiento}</label>
          <select id={`${id}-equipamiento`} className="control" name="equipamiento" defaultValue={e?.equipamiento ?? "maquina"}>
            {EQUIPAMIENTOS.map((q) => (
              <option key={q} value={q}>
                {etiquetas.equipamiento[q]}
              </option>
            ))}
          </select>
        </div>
        <div className="campo-p">
          <label htmlFor={`${id}-tipo`}>{te.tipo}</label>
          <select id={`${id}-tipo`} className="control" name="tipo" defaultValue={e?.tipo ?? "peso_reps"} aria-describedby={`${id}-tipo-ayuda`}>
            {TIPOS_EJERCICIO.map((q) => (
              <option key={q} value={q}>
                {etiquetas.tipoEjercicio[q]}
              </option>
            ))}
          </select>
          <span id={`${id}-tipo-ayuda`} className="ayuda">
            {te.tipoAyuda}
          </span>
        </div>
      </div>
      <CamposMusculos id={id} primario={e?.musculoPrimario ?? "pecho"} secundarios={e?.musculosSecundarios ?? []} />
      <div className="campo-p">
        <label htmlFor={`${id}-instrucciones`}>
          {te.instrucciones} <span className="muted">{te.opcional}</span>
        </label>
        <textarea id={`${id}-instrucciones`} className="control" name="instrucciones" rows={3} maxLength={4000} defaultValue={e?.instrucciones ?? ""} />
      </div>
      <div className="campo-p">
        <label htmlFor={`${id}-errores`}>
          {te.errores} <span className="muted">{te.opcional}</span>
        </label>
        <textarea id={`${id}-errores`} className="control" name="erroresComunes" rows={2} maxLength={4000} defaultValue={e?.erroresComunes ?? ""} />
      </div>
      <p className="xs muted">{te.sinImagen}</p>
    </FormDialogo>
  );
}

function AccionesEjercicio({ slug, e }: { slug: string; e: EjercicioDelGimnasio }) {
  return (
    <span className="grupo-botones acciones-fila">
      <Dialogo claseBoton="btn btn-secundario btn-chico" etiquetaBoton={t.editar(e.nombre)} boton={<Icono nombre="lapiz" />} titulo={t.ejercicio.editarTitulo}>
        <FormEjercicio slug={slug} e={e} />
      </Dialogo>
      <Dialogo claseBoton="btn btn-fantasma btn-chico" etiquetaBoton={t.borrar(e.nombre)} boton={<Icono nombre="papelera" />} titulo={t.ejercicio.borrarTitulo(e.nombre)}>
        <FormDialogo accion={borrarEjercicioAccion} ocultos={{ cadena: slug, ejercicioId: e.id }} enviar={t.ejercicio.borrarBoton} enviando={tc.guardando} peligro>
          <p>{t.ejercicio.borrarTexto}</p>
        </FormDialogo>
      </Dialogo>
    </span>
  );
}

async function VistaEjercicios({ supabase, ctx, f }: { supabase: Supabase; ctx: ContextoOk; f: FiltrosDeBiblioteca }) {
  const slug = ctx.cadena.slug;
  const { total, filas } = await listarEjercicios(supabase, ctx.cadena.id, f);
  const filtrando = Boolean(f.busqueda || f.equipamiento || f.musculo || f.tipo);
  const desde = (f.pagina - 1) * EJERCICIOS_POR_PAGINA;
  const opciones = <T extends string>(todos: string, lista: readonly T[], texto: (v: T) => string) => [
    { valor: "", texto: todos },
    ...lista.map((v) => ({ valor: v, texto: texto(v) })),
  ];
  return (
    <>
      <Filtros
        accion={`/panel/${slug}/biblioteca`}
        busqueda={{ nombre: "q", valor: f.busqueda, placeholder: t.buscar, etiqueta: t.buscar }}
        selectores={[
          { nombre: "equipamiento", etiqueta: t.equipamiento, valor: f.equipamiento ?? "", opciones: opciones(t.todoEquipamiento, EQUIPAMIENTOS, (v) => etiquetas.equipamiento[v]) },
          { nombre: "musculo", etiqueta: t.musculo, valor: f.musculo ?? "", opciones: opciones(t.todosMusculos, MUSCULOS, (v) => etiquetas.musculo[v]) },
          { nombre: "tipo", etiqueta: t.tipo, valor: f.tipo ?? "", opciones: opciones(t.todosTipos, TIPOS_EJERCICIO, (v) => etiquetas.tipoEjercicio[v]) },
        ]}
      />
      {filas.length === 0 ? (
        filtrando ? (
          <EstadoVacio icono="lupa" titulo={t.sinResultados} texto={t.pieEjercicios} />
        ) : (
          <EstadoVacio icono="biblioteca" titulo={t.vacioEjerciciosTitulo} texto={t.vacioEjerciciosTexto} />
        )
      ) : (
        <div className="caja caja-tabla">
          <Tabla
            titulo={t.vistas.ejercicios}
            filas={filas}
            clave={(e) => e.id}
            columnas={[
              {
                clave: "ejercicio",
                titulo: t.columnas.ejercicio,
                celda: (e) => (
                  <span className="ej-celda">
                    <span className="marcador" aria-hidden="true">
                      {inicialDe(e.musculoPrimario)}
                    </span>
                    <span className="persona-celda">
                      <b>{e.nombre}</b>
                      <span>{musculosDe(e)}</span>
                    </span>
                  </span>
                ),
              },
              { clave: "equipamiento", titulo: t.columnas.equipamiento, celda: (e) => etiquetas.equipamiento[e.equipamiento] },
              { clave: "tipo", titulo: t.columnas.tipo, celda: (e) => etiquetas.tipoEjercicio[e.tipo] },
              { clave: "acciones", titulo: tc.acciones, acciones: true, celda: (e) => <AccionesEjercicio slug={slug} e={e} /> },
            ]}
          />
          <div className="pie-tabla">
            <span>{t.cuentaEjercicios(total)}</span>
            <span className="xs muted">{t.pieEjercicios}</span>
          </div>
          {total > EJERCICIOS_POR_PAGINA ? (
            <Paginacion
              texto={t.rango(desde + 1, desde + filas.length, total)}
              anterior={f.pagina > 1 ? urlDeBiblioteca(slug, { ...f, pagina: f.pagina - 1 }) : null}
              siguiente={desde + filas.length < total ? urlDeBiblioteca(slug, { ...f, pagina: f.pagina + 1 }) : null}
            />
          ) : null}
        </div>
      )}
    </>
  );
}

// Máquinas (mockups 3–4, design D3) --------------------------------------------------

function FormMaquina({ slug, m, sedes }: { slug: string; m: MaquinaDelPanel | null; sedes: readonly SedeChica[] }) {
  const id = `maq-${m?.id ?? "nueva"}`;
  const tm = t.maquina;
  return (
    <FormDialogo
      accion={guardarMaquinaAccion}
      ocultos={{ cadena: slug, maquinaId: m?.id ?? "", ...(m ? { sedeId: m.sedeId } : {}) }}
      enviar={tc.guardar}
      enviando={tc.guardando}
    >
      <div className="grilla-2">
        <div className="campo-p">
          <label htmlFor={`${id}-nombre`}>{tm.nombre}</label>
          <input id={`${id}-nombre`} className="control" name="nombre" defaultValue={m?.nombre ?? ""} maxLength={80} required />
        </div>
        <div className="campo-p">
          <label htmlFor={`${id}-sede`}>{tm.sede}</label>
          {m ? (
            <input id={`${id}-sede`} className="control" value={m.sedeNombre} readOnly aria-describedby={`${id}-sede-ayuda`} />
          ) : (
            <select id={`${id}-sede`} className="control" name="sedeId" defaultValue={sedes[0]?.id} aria-describedby={`${id}-sede-ayuda`}>
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          )}
          <span id={`${id}-sede-ayuda`} className="ayuda">
            {m ? tm.sedeFija : tm.sedeAyuda}
          </span>
        </div>
      </div>
      <div className="campo-p">
        <label htmlFor={`${id}-ubicacion`}>
          {tm.ubicacion} <span className="muted">{t.ejercicio.opcional}</span>
        </label>
        <input id={`${id}-ubicacion`} className="control" name="ubicacion" defaultValue={m?.ubicacion ?? ""} maxLength={120} aria-describedby={`${id}-ubicacion-ayuda`} />
        <span id={`${id}-ubicacion-ayuda`} className="ayuda">
          {tm.ubicacionAyuda}
        </span>
      </div>
      <FotoDeMaquina fotoUrl={m?.fotoUrl ?? null} nombre={m?.nombre ?? ""} />
      <EjerciciosDeMaquina cadena={slug} iniciales={m?.ejercicios ?? []} />
      <div className="campo-p">
        <span className="etiqueta">{tm.codigo}</span>
        <div className="solo-lectura">
          <span>{m ? tm.codigoFijo : tm.codigoAuto}</span>
          {m ? <b className="codigo">{codigoLegible(m.codigo)}</b> : null}
        </div>
      </div>
    </FormDialogo>
  );
}

function TarjetaMaquina({ slug, m }: { slug: string; m: MaquinaDelPanel }) {
  const tm = t.maquinas;
  return (
    <article className="maq">
      <div className="maq-foto">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto pública de Storage, recortada por CSS */}
        {m.fotoUrl ? <img src={m.fotoUrl} alt={tm.fotoDe(m.nombre)} /> : <Icono nombre="maquina" />}
      </div>
      <div className="maq-info">
        <b>{m.nombre}</b>
        <span className="sm muted">{m.ubicacion ?? tm.sinUbicacion}</span>
        <span className="chips">
          <span className="chip">{tm.ejercicios(m.ejercicios.length)}</span>
        </span>
        <span className="codigo">{codigoLegible(m.codigo)}</span>
      </div>
      <div className="maq-pie grupo-botones">
        <Dialogo
          claseBoton="btn btn-secundario btn-chico"
          boton={
            <>
              <Icono nombre="lapiz" />
              {tm.editar}
            </>
          }
          etiquetaBoton={t.editar(m.nombre)}
          titulo={t.maquina.editarTitulo}
        >
          <FormMaquina slug={slug} m={m} sedes={[]} />
          <div className="dialogo-borrar">
            <Dialogo claseBoton="btn btn-fantasma btn-chico texto-peligro" boton={t.maquina.borrar} titulo={t.maquina.borrarTitulo(m.nombre)}>
              <FormDialogo accion={borrarMaquinaAccion} ocultos={{ cadena: slug, maquinaId: m.id }} enviar={t.maquina.borrar} enviando={tc.guardando} peligro>
                <p>{t.maquina.borrarTexto}</p>
              </FormDialogo>
            </Dialogo>
          </div>
        </Dialogo>
        <Link className="btn btn-fantasma btn-chico" href={`/panel/${slug}/biblioteca/maquinas/imprimir?maquina=${m.id}`}>
          <Icono nombre="qr" />
          {tm.imprimir}
        </Link>
      </div>
    </article>
  );
}

function VistaMaquinas({ ctx, f, maquinas, sedes }: { ctx: ContextoOk; f: FiltrosDeBiblioteca; maquinas: MaquinaDelPanel[]; sedes: readonly SedeChica[] }) {
  const slug = ctx.cadena.slug;
  const tm = t.maquinas;
  const elegidas = f.sedeId ? sedes.filter((s) => s.id === f.sedeId) : sedes;
  if (maquinas.length === 0) return <EstadoVacio icono="maquina" titulo={tm.vacioTitulo} texto={tm.vacioTexto} />;
  return (
    <>
      {sedes.length > 1 ? (
        <Filtros
          accion={`/panel/${slug}/biblioteca`}
          ocultos={{ vista: "maquinas" }}
          selectores={[{ nombre: "sede", etiqueta: tm.sede, valor: f.sedeId ?? "", opciones: [{ valor: "", texto: tm.todasLasSedes }, ...sedes.map((s) => ({ valor: s.id, texto: s.nombre }))] }]}
        />
      ) : null}
      {elegidas.map((s) => {
        const deLaSede = maquinas.filter((m) => m.sedeId === s.id);
        return (
          <section key={s.id} className="grupo-sede" aria-labelledby={`sede-${s.id}`}>
            <div className="grupo-sede-cab">
              <h2 id={`sede-${s.id}`}>
                {s.nombre} <span className="sm muted">{tm.cuenta(deLaSede.length)}</span>
              </h2>
              {deLaSede.length > 0 ? (
                <Link className="btn btn-secundario btn-chico" href={`/panel/${slug}/biblioteca/maquinas/imprimir?sede=${s.id}`}>
                  <Icono nombre="imprimir" />
                  {tm.imprimirSede(s.nombre)}
                </Link>
              ) : null}
            </div>
            {deLaSede.length > 0 ? (
              <div className="maquinas">
                {deLaSede.map((m) => (
                  <TarjetaMaquina key={m.id} slug={slug} m={m} />
                ))}
              </div>
            ) : (
              <p className="sm muted">{tm.vacioSede}</p>
            )}
          </section>
        );
      })}
    </>
  );
}

// Página -------------------------------------------------------------------------

/** Biblioteca (mockups 1–4, design D1): ejercicios del gimnasio y, con el módulo, máquinas con QR. */
async function Biblioteca({ params, searchParams }: PageProps<"/panel/[cadena]/biblioteca">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "biblioteca");
  const supabase = await clienteServidor();
  const modulo = await moduloDeMaquinas(supabase, ctx.cadena.id);
  const f = filtrosDeBiblioteca(await searchParams, modulo);

  // Sedes que gestiona: el Jefe todas; la admin de sede, las suyas (las mismas que puede editar).
  const sedes: SedeChica[] = modulo
    ? (await listarSedes(supabase, ctx.cadena.id)).filter((s) => s.editable && s.estado === "activa").map((s) => ({ id: s.id, nombre: s.nombre }))
    : [];
  const [maquinas, cantidadEjercicios] = await Promise.all([
    modulo ? listarMaquinas(supabase, ctx.cadena.id, ctx.sedes === "todas" ? "todas" : sedes.map((s) => s.id)) : Promise.resolve([]),
    contarEjercicios(supabase, ctx.cadena.id),
  ]);

  const nuevo =
    f.vista === "maquinas" ? (
      sedes.length > 0 ? (
        <Dialogo
          claseBoton="btn btn-primario"
          boton={
            <>
              <Icono nombre="mas" />
              {t.nuevaMaquina}
            </>
          }
          titulo={t.maquina.nuevaTitulo}
        >
          <FormMaquina slug={slug} m={null} sedes={sedes} />
        </Dialogo>
      ) : null
    ) : (
      <Dialogo
        claseBoton="btn btn-primario"
        boton={
          <>
            <Icono nombre="mas" />
            {t.nuevoEjercicio}
          </>
        }
        titulo={t.ejercicio.nuevoTitulo}
      >
        <FormEjercicio slug={slug} e={null} />
      </Dialogo>
    );

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={modulo ? t.bajada : t.bajadaSinModulo}>
        {nuevo}
      </Cabecera>
      {modulo ? (
        <Pestanas
          etiqueta={t.vistasEtiqueta}
          actual={f.vista}
          items={[
            { id: "ejercicios", texto: t.vistas.ejercicios, href: urlDeBiblioteca(slug, { vista: "ejercicios" }), cuenta: cantidadEjercicios },
            { id: "maquinas", texto: t.vistas.maquinas, href: urlDeBiblioteca(slug, { vista: "maquinas" }), cuenta: maquinas.length },
          ]}
        />
      ) : null}
      {f.vista === "maquinas" ? <VistaMaquinas ctx={ctx} f={f} maquinas={maquinas} sedes={sedes} /> : <VistaEjercicios supabase={supabase} ctx={ctx} f={f} />}
    </>
  );
}

export default function PaginaBiblioteca(props: PageProps<"/panel/[cadena]/biblioteca">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Biblioteca {...props} />
    </Suspense>
  );
}
