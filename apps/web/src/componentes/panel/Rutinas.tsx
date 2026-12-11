import { etiquetas, MAX_NOMBRE_RUTINA, resumenObjetivos, segmentosDeRutina, type UnidadPeso } from "@app/shared";
import Link from "next/link";
import { borrarRutinaAccion, duplicarRutinaAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { textos } from "@/i18n/es-AR";
import { nombreDeCopia, TIPOS_EDITABLES, type DetalleDeRutina, type EjercicioDelDetalle, type RutinaDelPanel } from "@/lib/panel/rutinas";
import { puedeCrear, type AccionesDeRutina, type PestanaDeRutinas, type TipoDeRutina } from "@/lib/panel/rutinas-acciones";
import type { RolDeStaff } from "@/lib/panel/secciones";
import { fechaCorta } from "@/lib/plataforma/formato";
import { Insignia } from "./Base";
import { Dialogo, FormDialogo } from "./Dialogo";
import { Icono } from "./Icono";
import { Cabecera, Pestanas } from "./Partes";

/**
 * Piezas de servidor de la sección Rutinas (C-39, mockups 1–3 y 9). Los permisos los decide
 * `accionesDeRutina`; la base los vuelve a validar en cada acción (design D1).
 */

const t = textos.panel.rutinas;
const tc = textos.panel.comun;

export const rutaDeRutinas = (slug: string) => `/panel/${slug}/rutinas`;

export function urlDePestana(slug: string, p: PestanaDeRutinas, extra: Readonly<Record<string, string>> = {}): string {
  if (p === "asignaciones") return `${rutaDeRutinas(slug)}/asignaciones`;
  const q = new URLSearchParams({ pestana: p, ...extra });
  return `${rutaDeRutinas(slug)}?${q.toString()}`;
}

/** La pestaña donde vive una rutina, para las migas. */
export function pestanaDeTipo(tipo: TipoDeRutina, propia: boolean): PestanaDeRutinas {
  if (tipo === "general") return "generales";
  if (tipo === "plantilla_gimnasio") return "gimnasio";
  return propia ? "mias" : "otros";
}

export function InsigniaDeTipo({ tipo }: { tipo: TipoDeRutina }) {
  return <Insignia tipo={tipo === "plantilla_gimnasio" || tipo === "plantilla_entrenador" ? "acento" : "neutra"}>{t.tipos[tipo]}</Insignia>;
}

/** Cabecera y pestañas de la sección (D5): las mismas en la lista y en Asignaciones. */
export function CabeceraDeRutinas(props: {
  slug: string;
  roles: readonly RolDeStaff[];
  pestanas: readonly PestanaDeRutinas[];
  actual: PestanaDeRutinas;
  cuentas: Partial<Record<PestanaDeRutinas, number>>;
}) {
  const admin = props.roles.includes("jefe_admin") || props.roles.includes("admin_sede");
  const entrenador = props.roles.includes("entrenador");
  const nueva =
    props.actual === "asignaciones" ? null : admin && (props.actual === "gimnasio" || !entrenador) ? (
      <Link className="btn btn-primario" href={`${rutaDeRutinas(props.slug)}/nueva?tipo=plantilla_gimnasio`}>
        <Icono nombre="mas" />
        {t.nuevaPlantilla}
      </Link>
    ) : entrenador ? (
      <Link className="btn btn-primario" href={`${rutaDeRutinas(props.slug)}/nueva`}>
        <Icono nombre="mas" />
        {t.nuevaRutina}
      </Link>
    ) : null;
  return (
    <>
      <Cabecera titulo={t.titulo} bajada={entrenador ? t.bajadaEntrenador : t.bajadaAdmin}>
        {nueva}
      </Cabecera>
      <Pestanas
        etiqueta={t.pestanasEtiqueta}
        actual={props.actual}
        items={props.pestanas.map((p) => ({ id: p, texto: t.pestanas[p], href: urlDePestana(props.slug, p), cuenta: props.cuentas[p] ?? null }))}
      />
    </>
  );
}

// Tarjeta (mockups 1 y 2) ---------------------------------------------------------------

function Meta({ r, propia }: { r: RutinaDelPanel; propia: boolean }) {
  const partes: string[] = [t.ejercicios(r.cantidad)];
  if (r.tipo === "plantilla_entrenador") partes.push(propia || !r.autor ? t.visibleCadena : t.deAutor(r.autor));
  if (r.tipo === "para_asignar") {
    partes.push(r.asignadas > 0 ? t.asignadaA(r.asignadas) : t.sinAsignar);
    if (r.origenNombre) partes.push(t.deOrigen(r.origenNombre));
  }
  if (r.tipo === "plantilla_gimnasio") partes.push(t.actualizada(fechaCorta(r.actualizadoEn)));
  return (
    <div className="meta">
      {partes.map((p) => (
        <span key={p} className="num">
          {p}
        </span>
      ))}
    </div>
  );
}

export function TarjetaRutina(props: { slug: string; r: RutinaDelPanel; acciones: AccionesDeRutina; roles: readonly RolDeStaff[]; uid: string }) {
  const { slug, r, acciones } = props;
  const href = `${rutaDeRutinas(slug)}/${r.id}`;
  return (
    <article className="rut">
      <div className="rut-cab">
        <h3>
          <Link href={href}>{r.nombre}</Link>
        </h3>
        <InsigniaDeTipo tipo={r.tipo} />
      </div>
      <p className="resumen">{r.resumen}</p>
      <Meta r={r} propia={r.usuarioId === props.uid} />
      <div className="pie">
        {acciones.asignar ? (
          <Link className="btn btn-primario btn-chico" href={`${href}/asignar`}>
            <Icono nombre="asignar" />
            {t.acciones.asignar}
          </Link>
        ) : null}
        {acciones.editar ? (
          <Link className="btn btn-secundario btn-chico" href={`${href}/editar`}>
            <Icono nombre="lapiz" />
            {t.acciones.editar}
          </Link>
        ) : null}
        {acciones.duplicar && !acciones.asignar ? <DialogoDuplicar slug={slug} r={r} roles={props.roles} chico /> : null}
        {/* El entrenador borra desde el detalle (mockup 1); la administración, también desde la tarjeta (mockup 2). */}
        {acciones.borrar && !acciones.asignar ? <DialogoBorrar slug={slug} r={r} /> : null}
      </div>
    </article>
  );
}

// Duplicar y borrar (D8 y mockup 9) -------------------------------------------------------

export function DialogoDuplicar(props: { slug: string; r: Pick<RutinaDelPanel, "id" | "nombre" | "tipo">; roles: readonly RolDeStaff[]; chico?: boolean }) {
  const { r } = props;
  const tipos = TIPOS_EDITABLES.filter((x) => puedeCrear(x, props.roles));
  if (tipos.length === 0) return null;
  // Por defecto, el mismo tipo si se puede crear; si no, el primero permitido.
  const inicial = tipos.find((x) => x === r.tipo) ?? tipos[0];
  const id = `dup-${r.id}`;
  const soloEntrenador = !props.roles.includes("jefe_admin") && !props.roles.includes("admin_sede");
  return (
    <Dialogo
      claseBoton={props.chico ? "btn btn-secundario btn-chico" : "btn btn-secundario"}
      boton={
        <>
          <Icono nombre="copiar" />
          {soloEntrenador && !props.chico ? t.acciones.duplicarMias : t.acciones.duplicar}
        </>
      }
      titulo={t.duplicarDialogo.titulo(r.nombre)}
    >
      <FormDialogo accion={duplicarRutinaAccion} ocultos={{ cadena: props.slug, rutinaId: r.id, ...(tipos.length === 1 ? { tipo: inicial ?? "" } : {}) }} enviar={t.duplicarDialogo.enviar} enviando={tc.guardando}>
        <div className="campo-p">
          <label htmlFor={`${id}-nombre`}>{t.duplicarDialogo.nombre}</label>
          <input id={`${id}-nombre`} className="control" name="nombre" defaultValue={nombreDeCopia(r.nombre, t.prefijoCopia)} maxLength={MAX_NOMBRE_RUTINA} required />
        </div>
        {tipos.length > 1 ? (
          <div className="campo-p">
            <label htmlFor={`${id}-tipo`}>{t.duplicarDialogo.tipo}</label>
            <select id={`${id}-tipo`} className="control" name="tipo" defaultValue={inicial}>
              {tipos.map((x) => (
                <option key={x} value={x}>
                  {t.tiposLargos[x]}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="sm muted">{inicial ? t.tiposLargos[inicial] : null}</p>
        )}
      </FormDialogo>
    </Dialogo>
  );
}

export function DialogoBorrar(props: { slug: string; r: Pick<RutinaDelPanel, "id" | "nombre" | "tipo" | "asignadas">; volverALista?: boolean; grande?: boolean }) {
  const { r } = props;
  const tb = t.borrarDialogo;
  return (
    <Dialogo
      claseBoton={props.grande ? "btn btn-fantasma" : "btn btn-fantasma btn-chico"}
      boton={
        <>
          <Icono nombre="papelera" />
          {t.acciones.borrar}
        </>
      }
      titulo={tb.titulo(r.nombre)}
    >
      <FormDialogo
        accion={borrarRutinaAccion}
        ocultos={{ cadena: props.slug, rutinaId: r.id, ...(props.volverALista ? { volverALista: "1" } : {}) }}
        enviar={tb.enviar}
        enviando={tc.guardando}
        peligro
      >
        {r.tipo === "para_asignar" && r.asignadas > 0 ? (
          <>
            <div className="nota nota-aviso">
              <Icono nombre="alerta" />
              <div>
                <b>{tb.asignadaTitulo(r.asignadas)}</b>
                {tb.asignadaTexto}
              </div>
            </div>
            <p className="sm muted">{tb.copia}</p>
          </>
        ) : (
          <p>{tb.plantilla}</p>
        )}
      </FormDialogo>
    </Dialogo>
  );
}

// Detalle (mockup 3) -------------------------------------------------------------------

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function FilaEjercicio({ e, n, unidad }: { e: EjercicioDelDetalle; n: number; unidad: UnidadPeso }) {
  const objetivos = resumenObjetivos(e, e.tipoEjercicio, unidad);
  return (
    <div className="fila-ej">
      <span className="n" aria-hidden="true">
        {n}
      </span>
      <div>
        <b>{e.nombre}</b>
        <span className="objetivo num">{e.borrado ? t.detalle.noDisponible : objetivos || t.detalle.sinObjetivos}</span>
        {e.notas ? <span className="objetivo">{e.notas}</span> : null}
        <span className="solo-lector">{`${etiquetas.equipamiento[e.equipamiento]} · ${etiquetas.musculo[e.musculoPrimario]}`}</span>
      </div>
    </div>
  );
}

/** Ejercicios en orden, con las superseries y circuitos agrupados (C-13 `segmentosDeRutina`). */
export function ListaDeEjercicios({ rutina, unidad }: { rutina: DetalleDeRutina; unidad: UnidadPeso }) {
  if (rutina.ejercicios.length === 0) return <p className="muted">{t.detalle.sinEjercicios}</p>;
  let grupo = 0;
  return (
    <div className="lista-ej">
      {segmentosDeRutina(rutina.ejercicios).map((s) => {
        const filas = s.indices.map((i) => {
          const e = rutina.ejercicios[i];
          return e ? <FilaEjercicio key={i} e={e} n={i + 1} unidad={unidad} /> : null;
        });
        if (s.tipo === "suelto") return filas;
        const letra = LETRAS[grupo++ % LETRAS.length] ?? "";
        return (
          <div key={`g-${s.indices[0]}`} className="superserie">
            <div className="superserie-cab">{s.tipo === "circuito" ? t.detalle.circuito(letra) : t.detalle.superserie(letra)}</div>
            {filas}
          </div>
        );
      })}
    </div>
  );
}
