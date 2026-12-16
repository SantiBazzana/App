import { Suspense } from "react";
import { agregarSedeAccion, quitarSedeAccion, reenviarMailEquipoAccion, sumarAlEquipoAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { Campo, Insignia } from "@/componentes/panel/Base";
import { BotonAccion, Dialogo, FormDialogo } from "@/componentes/panel/Dialogo";
import { Icono } from "@/componentes/panel/Icono";
import { Cabecera, ChipsDeSede, PersonaCelda } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import type { ContextoOk } from "@/lib/panel/accion";
import { agruparEquipo, listarEquipo, type PersonaDelEquipo } from "@/lib/panel/equipo";
import { exigirSeccion } from "@/lib/panel/guardas";
import { listarSedes } from "@/lib/panel/sedes";
import { contextoDelPanel } from "@/lib/panel/servidor";
import type { SedeChica } from "@/lib/panel/socios";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.equipo;
const tc = textos.panel.comun;
const tr = textos.panel.roles;

function SelectorSede({ id, sedes }: { id: string; sedes: SedeChica[] }) {
  return (
    <Campo id={id} etiqueta={t.dialogo.sede}>
      {(aria) => (
        <select {...aria} className="control" name="sedeId" defaultValue={sedes[0]?.id}>
          {sedes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </select>
      )}
    </Campo>
  );
}

/** Acciones de una fila (D7): sumar a otra sede, quitar de una sede y reenviar el mail. */
function Acciones({ p, slug, gestionables }: { p: PersonaDelEquipo; slug: string; gestionables: SedeChica[] }) {
  if (p.rol === "jefe_admin") return <span className="xs muted">{t.laGestionaPlataforma}</span>;
  const otras = gestionables.filter((s) => !p.sedes.some((x) => x.id === s.id));
  const quitables = p.sedes.filter((s) => gestionables.some((g) => g.id === s.id));
  const ocultos = { cadena: slug, usuarioId: p.usuarioId, rol: p.rol };
  return (
    <span className="acciones-fila">
      {!p.conContrasena ? (
        <>
          <Insignia tipo="aviso">{t.sinContrasena}</Insignia>
          <BotonAccion accion={reenviarMailEquipoAccion} ocultos={ocultos}>
            <Icono nombre="reenviar" />
            {t.reenviarMail}
          </BotonAccion>
        </>
      ) : null}
      {otras.length > 0 ? (
        <Dialogo
          claseBoton="btn btn-secundario btn-chico"
          boton={
            <>
              <Icono nombre="mas" />
              {t.agregarSede}
            </>
          }
          etiquetaBoton={t.agregarSedeTitulo(p.nombre)}
          titulo={t.agregarSedeTitulo(p.nombre)}
        >
          <FormDialogo accion={agregarSedeAccion} ocultos={ocultos} enviar={t.agregarSede} enviando={tc.guardando} icono="mas">
            <SelectorSede id={`sumar-${p.membresiaId}`} sedes={otras} />
          </FormDialogo>
        </Dialogo>
      ) : null}
      {quitables.length > 0 ? (
        <Dialogo claseBoton="btn btn-fantasma btn-chico" boton={t.quitarSede} titulo={t.quitarSedeTitulo(p.nombre)}>
          <FormDialogo accion={quitarSedeAccion} ocultos={ocultos} enviar={t.quitarSede} enviando={tc.guardando} peligro>
            <SelectorSede id={`quitar-${p.membresiaId}`} sedes={quitables} />
            {p.sedes.length === 1 ? <p className="xs muted">{t.quitarAviso}</p> : null}
            {p.rol === "nutricionista" ? <p className="nota nota-aviso">{t.quitarAvisoNutricionista}</p> : null}
          </FormDialogo>
        </Dialogo>
      ) : null}
    </span>
  );
}

function SumarAlEquipo({ slug, gestionables, esJefe }: { slug: string; gestionables: SedeChica[]; esJefe: boolean }) {
  const d = t.dialogo;
  return (
    <Dialogo
      claseBoton="btn btn-primario"
      boton={
        <>
          <Icono nombre="mas" />
          {t.sumar}
        </>
      }
      titulo={d.titulo}
      bajada={d.bajada}
    >
      <FormDialogo accion={sumarAlEquipoAccion} ocultos={{ cadena: slug }} enviar={d.sumar} enviando={d.sumando} icono="mail">
        <Campo id="equipo-nombre" etiqueta={d.nombre}>
          {(aria) => <input {...aria} className="control" name="nombre" autoComplete="off" maxLength={120} required />}
        </Campo>
        <Campo id="equipo-email" etiqueta={d.email}>
          {(aria) => <input {...aria} className="control" name="email" type="email" autoComplete="off" required />}
        </Campo>
        <Campo id="equipo-rol" etiqueta={d.rol} ayuda={`${d.rolAyuda} ${d.ayudaNutricionista}`}>
          {(aria) => (
            <select {...aria} className="control" name="rol" defaultValue="entrenador">
              <option value="entrenador">{t.roles.entrenador}</option>
              <option value="nutricionista">{t.roles.nutricionista}</option>
              {esJefe ? <option value="admin_sede">{t.roles.admin_sede}</option> : null}
            </select>
          )}
        </Campo>
        <SelectorSede id="equipo-sede" sedes={gestionables} />
      </FormDialogo>
    </Dialogo>
  );
}

async function Equipo({ params }: { params: Promise<{ cadena: string }> }) {
  const { cadena: slug } = await params;
  const ctx: ContextoOk = exigirSeccion(await contextoDelPanel(slug), "equipo");
  const supabase = await clienteServidor();
  const [personas, sedes] = await Promise.all([listarEquipo(supabase, ctx.cadena.id), listarSedes(supabase, ctx.cadena.id)]);
  const gestionables = sedes.filter((s) => s.editable && s.estado === "activa").map((s) => ({ id: s.id, nombre: s.nombre }));
  const esJefe = ctx.sedes === "todas" || ctx.roles.includes("jefe_admin");
  const c = t.columnas;

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={esJefe ? t.bajadaJefe : t.bajadaAdmin(gestionables.map((s) => s.nombre).join(", "))}>
        {gestionables.length > 0 ? <SumarAlEquipo slug={slug} gestionables={gestionables} esJefe={esJefe} /> : null}
      </Cabecera>
      <section className="caja">
        {agruparEquipo(personas).map((g) => (
          <div key={g.rol}>
            <div className="grupo-tit">
              <h2>{t.grupos[g.rol]}</h2>
              <span className="sm muted num">{g.personas.length}</span>
            </div>
            <table className="tabla fija">
              <caption className="solo-lector">{t.grupos[g.rol]}</caption>
              <colgroup>
                <col className="col-persona" />
                <col className="col-rol" />
                <col className="col-sedes" />
                <col className="col-acciones" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">{c.persona}</th>
                  <th scope="col">{c.rol}</th>
                  <th scope="col">{c.sedes}</th>
                  <th scope="col" className="der">
                    <span className="solo-lector">{tc.acciones}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {g.personas.map((p) => {
                  const yo = p.usuarioId === ctx.persona.id;
                  return (
                    <tr key={p.membresiaId}>
                      <td data-etiqueta={c.persona}>
                        <PersonaCelda nombre={p.nombre} detalle={p.email} />
                      </td>
                      <td data-etiqueta={c.rol}>{yo ? t.vos(tr[p.rol]) : tr[p.rol]}</td>
                      <td data-etiqueta={c.sedes}>
                        <ChipsDeSede sedes={p.rol === "jefe_admin" ? [t.todaLaCadena] : p.sedes.map((s) => s.nombre)} />
                      </td>
                      <td className="der">{yo || !(esJefe || p.rol === "entrenador" || p.rol === "nutricionista") ? null : <Acciones p={p} slug={slug} gestionables={gestionables} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </section>
    </>
  );
}

export default function PaginaEquipo({ params }: PageProps<"/panel/[cadena]/equipo">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Equipo params={params} />
    </Suspense>
  );
}
