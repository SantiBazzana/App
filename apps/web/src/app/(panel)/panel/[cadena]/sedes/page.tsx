import { Suspense } from "react";
import { cerrarSedeAccion, guardarSedeAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { Campo, Insignia } from "@/componentes/panel/Base";
import { Dialogo, FormDialogo } from "@/componentes/panel/Dialogo";
import { Icono } from "@/componentes/panel/Icono";
import { Cabecera } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { ZONAS_HORARIAS, listarSedes, type SedeDelPanel } from "@/lib/panel/sedes";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.sedes;
const tc = textos.panel.comun;
const ZONAS: Readonly<Record<string, string>> = t.zonas;
const zonaLegible = (z: string) => ZONAS[z] ?? z;

/** Formulario de crear o editar una sede (mockup 19). */
function FormSede({ slug, sede }: { slug: string; sede: SedeDelPanel | null }) {
  const id = sede?.id ?? "nueva";
  const zona = sede?.zonaHoraria || ZONAS_HORARIAS[0];
  const zonas = (ZONAS_HORARIAS as readonly string[]).includes(zona) ? ZONAS_HORARIAS : [zona, ...ZONAS_HORARIAS];
  return (
    <FormDialogo accion={guardarSedeAccion} ocultos={{ cadena: slug, sedeId: sede?.id ?? "" }} enviar={tc.guardar} enviando={tc.guardando}>
      <Campo id={`sede-nombre-${id}`} etiqueta={t.nombre}>
        {(aria) => <input {...aria} className="control" name="nombre" defaultValue={sede?.nombre ?? ""} maxLength={80} required />}
      </Campo>
      <Campo id={`sede-direccion-${id}`} etiqueta={t.direccion}>
        {(aria) => <input {...aria} className="control" name="direccion" defaultValue={sede?.direccion ?? ""} maxLength={200} />}
      </Campo>
      <Campo id={`sede-zona-${id}`} etiqueta={t.zona} ayuda={t.zonaAyuda}>
        {(aria) => (
          <select {...aria} className="control" name="zonaHoraria" defaultValue={zona}>
            {zonas.map((z) => (
              <option key={z} value={z}>
                {zonaLegible(z)}
              </option>
            ))}
          </select>
        )}
      </Campo>
    </FormDialogo>
  );
}

function TarjetaSede({ s, slug, esJefe }: { s: SedeDelPanel; slug: string; esJefe: boolean }) {
  const cerrada = s.estado === "cerrada";
  return (
    <div className={cerrada ? "sede-tarjeta cerrada" : "sede-tarjeta"}>
      <div className="sede-cab">
        <h2>{s.nombre}</h2>
        {cerrada ? <Insignia tipo="neutra">{t.cerrada}</Insignia> : <Insignia tipo="ok">{t.activa}</Insignia>}
      </div>
      <dl className="sede-datos">
        <dt>{t.direccion}</dt>
        <dd>{s.direccion ?? t.sinDireccion}</dd>
        <dt>{t.zona}</dt>
        <dd>{s.zonaHoraria ? zonaLegible(s.zonaHoraria) : "—"}</dd>
      </dl>
      {cerrada ? (
        <p className="xs muted">{t.reabre}</p>
      ) : (
        <div className="sede-nums">
          <span>
            <b>{s.sociosActivos}</b>
            {t.socios(s.sociosActivos)}
          </span>
          <span>
            <b>{s.equipo}</b>
            {t.equipo}
          </span>
        </div>
      )}
      {!cerrada && s.editable ? (
        <div className="grupo-botones">
          <Dialogo
            claseBoton="btn btn-secundario btn-chico"
            boton={
              <>
                <Icono nombre="lapiz" />
                {t.editar}
              </>
            }
            titulo={t.editarTitulo}
          >
            <FormSede slug={slug} sede={s} />
          </Dialogo>
          {esJefe ? (
            <Dialogo claseBoton="btn btn-fantasma btn-chico" boton={t.cerrar} titulo={t.cerrarTitulo(s.nombre)}>
              <FormDialogo accion={cerrarSedeAccion} ocultos={{ cadena: slug, sedeId: s.id }} enviar={t.cerrar} enviando={tc.guardando} peligro>
                <ul className="lista-puntos">
                  {t.cerrarPuntos.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </FormDialogo>
            </Dialogo>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Sedes (mockups 18–20, design D8): el jefe crea, edita y cierra; el admin edita las suyas. */
async function Sedes({ params }: { params: Promise<{ cadena: string }> }) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "sedes");
  const sedes = await listarSedes(await clienteServidor(), ctx.cadena.id);
  const esJefe = ctx.sedes === "todas" || ctx.roles.includes("jefe_admin");
  const activas = sedes.filter((s) => s.estado === "activa");
  const cerradas = sedes.filter((s) => s.estado === "cerrada");

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={t.bajada(ctx.cadena.nombre)}>
        {esJefe ? (
          <Dialogo
            claseBoton="btn btn-primario"
            boton={
              <>
                <Icono nombre="mas" />
                {t.nueva}
              </>
            }
            titulo={t.nuevaTitulo}
          >
            <FormSede slug={slug} sede={null} />
          </Dialogo>
        ) : null}
      </Cabecera>
      <div className="sedes-grid">
        {activas.map((s) => (
          <TarjetaSede key={s.id} s={s} slug={slug} esJefe={esJefe} />
        ))}
      </div>
      {cerradas.length > 0 ? (
        <>
          <div className="grupo-tit sedes-cerradas">
            <h2>{t.cerradas}</h2>
            <span className="sm muted num">{cerradas.length}</span>
          </div>
          <div className="sedes-grid">
            {cerradas.map((s) => (
              <TarjetaSede key={s.id} s={s} slug={slug} esJefe={esJefe} />
            ))}
          </div>
        </>
      ) : null}
    </>
  );
}

export default function PaginaSedes({ params }: PageProps<"/panel/[cadena]/sedes">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Sedes params={params} />
    </Suspense>
  );
}
