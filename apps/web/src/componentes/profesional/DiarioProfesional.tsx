import { type DiarioAbierto, type Informe as DatosInforme } from "@app/shared";
import Link from "next/link";
import { Dia, Entreno } from "@/componentes/compartido/Informe";
import { textos } from "@/i18n/es-AR";
import { diaCorto, diaLargo, numero } from "@/lib/compartido/formato";
import { FormularioMetas, HabilitarDeficit, type ValoresDeMeta } from "./FormularioMetas";

const t = textos.profesional;
const tc = textos.compartido;

export type Pestana =
  "comidas" | "peso" | "entrenamientos" | "medidas" | "fotos_progreso" | "metas";

/** Las pestañas a las que tiene derecho este acceso, en el orden del mockup 14. */
export function pestanasDe(datos: DiarioAbierto): Pestana[] {
  const s = datos.secciones;
  const lista: Pestana[] = [];
  if (s.includes("comidas")) lista.push("comidas");
  if (s.includes("peso")) lista.push("peso");
  if (s.includes("entrenamientos")) lista.push("entrenamientos");
  if (s.includes("medidas")) lista.push("medidas");
  if (s.includes("fotos_progreso")) lista.push("fotos_progreso");
  if (datos.puedeEditarMetas || (datos.metas?.length ?? 0) > 0) lista.push("metas");
  return lista;
}

const valoresDe = (
  m: NonNullable<DiarioAbierto["metas"]>[number] | undefined,
): ValoresDeMeta | null =>
  m
    ? {
        kcal: m.kcal,
        proteinasG: m.proteinasG,
        carbohidratosG: m.carbohidratosG,
        grasasG: m.grasasG,
        aguaMl: m.aguaMl,
      }
    : null;

function Metas({
  datos,
  accesoId,
  nombre,
}: {
  datos: DiarioAbierto;
  accesoId: string;
  nombre: string;
}) {
  const vigentes = [...(datos.metas ?? [])].sort((a, b) =>
    b.vigenteDesde.localeCompare(a.vigenteDesde),
  );
  const ultima = vigentes[0];
  const delTipo = (tipo: string) =>
    vigentes.find((m) => m.tipoDia === tipo && m.vigenteDesde === ultima?.vigenteDesde);
  return (
    <div className="compartido-columnas">
      <div>
        <h2>{t.metasTitulo(nombre)}</h2>
        {vigentes.slice(0, 4).map((m) => (
          <article key={`${m.vigenteDesde}-${m.tipoDia}`} className="compartido-tarjeta">
            <div className="compartido-fila">
              <b>{diaLargo(m.vigenteDesde)}</b>
              {m.origen === "profesional" ? (
                <span className="texto-tenue">{t.metaDeProfesional}</span>
              ) : null}
            </div>
            <p>{`${numero(m.kcal)} ${tc.kcal} · P ${numero(m.proteinasG)} g · C ${numero(m.carbohidratosG)} g · G ${numero(m.grasasG)} g`}</p>
          </article>
        ))}
      </div>
      <div>
        {datos.puedeEditarMetas && datos.cadenaActiva ? (
          <>
            <FormularioMetas
              version={ultima?.vigenteDesde ?? "nueva"}
              accesoId={accesoId}
              objetivo={ultima?.objetivo ?? "mantener"}
              todos={valoresDe(delTipo("todos"))}
              entreno={valoresDe(delTipo("entreno"))}
              descanso={valoresDe(delTipo("descanso"))}
            />
            {datos.esMenor ? (
              <HabilitarDeficit accesoId={accesoId} habilitado={datos.deficitHabilitado} />
            ) : null}
          </>
        ) : (
          <p className="compartido-tarjeta" role="status">
            {datos.puedeEditarMetas ? t.cadenaSuspendida : t.soloLectura(nombre)}
          </p>
        )}
      </div>
    </div>
  );
}

export function DiarioProfesional({
  accesoId,
  datos,
  informe,
  fotos,
  fotosProgreso,
  pestana,
  rangos,
}: {
  accesoId: string;
  datos: DiarioAbierto;
  informe: DatosInforme;
  fotos: Record<string, string>;
  fotosProgreso: Record<string, string>;
  pestana: Pestana;
  rangos: { dias: number; activo: boolean }[];
}) {
  const nombre = datos.nombre || t.personaSinNombre;
  const pestanas = pestanasDe(datos);
  const enlace = (p: Pestana, dias?: number) =>
    `/profesional/socio/${accesoId}?seccion=${p}${dias ? `&dias=${dias}` : ""}`;
  const activa = rangos.find((r) => r.activo)?.dias;
  const etiquetaRango = (d: number) =>
    d === 7 ? t.rango.siete : d === 30 ? t.rango.treinta : t.rango.noventa;

  return (
    <>
      <header>
        <Link className="enlace" href="/profesional">
          {t.volver}
        </Link>
        <p className="tutor-gimnasio">{`${datos.cadena} · ${t.marca}`}</p>
        <h1>{t.diarioTitulo(nombre)}</h1>
        <p className="texto-tenue">
          {t.diarioSubtitulo(diaLargo(datos.desde), diaLargo(datos.hasta), diaLargo(datos.venceEn.slice(0, 10)))}
        </p>
      </header>

      <nav className="compartido-fila" aria-label={t.diarioTitulo(nombre)}>
        <div className="compartido-fila">
          {pestanas.map((p) => (
            <Link
              key={p}
              className="enlace"
              href={enlace(p, activa)}
              aria-current={p === pestana ? "page" : undefined}
            >
              {p === pestana ? <b>{t.pestanas[p]}</b> : t.pestanas[p]}
            </Link>
          ))}
        </div>
        {pestana !== "metas" ? (
          <div className="compartido-fila">
            {rangos.map((r) => (
              <Link
                key={r.dias}
                className="enlace"
                href={enlace(pestana, r.dias)}
                aria-current={r.activo ? "true" : undefined}
              >
                {r.activo ? <b>{etiquetaRango(r.dias)}</b> : etiquetaRango(r.dias)}
              </Link>
            ))}
          </div>
        ) : null}
      </nav>

      {pestana === "comidas" ? (
        informe.dias.length === 0 ? (
          <p className="compartido-tarjeta">{t.sinRegistros}</p>
        ) : (
          <div>
            {informe.promedio ? (
              <p className="texto-tenue">{`${tc.promedio}: ${numero(informe.promedio.kcal)} ${tc.kcal} · ${tc.deDias(informe.promedio.diasConRegistro, informe.promedio.diasDelRango)}`}</p>
            ) : null}
            {informe.dias.map((d) => (
              <Dia key={d.fecha} dia={d} fotos={datos.secciones.includes("fotos") ? fotos : {}} />
            ))}
          </div>
        )
      ) : null}

      {pestana === "peso" ? (
        informe.peso.length === 0 ? (
          <p className="compartido-tarjeta">{t.sinRegistros}</p>
        ) : (
          <section className="compartido-tarjeta">
            <h2>{tc.peso}</h2>
            {informe.peso.map((p) => (
              <div key={p.fecha} className="compartido-fila">
                <span>{diaCorto(p.fecha)}</span>
                <b>{`${numero(p.kg)} kg`}</b>
              </div>
            ))}
          </section>
        )
      ) : null}

      {pestana === "entrenamientos" ? (
        informe.entrenamientos.length === 0 ? (
          <p className="compartido-tarjeta">{t.sinRegistros}</p>
        ) : (
          informe.entrenamientos.map((e, i) => <Entreno key={i} e={e} />)
        )
      ) : null}

      {pestana === "medidas" ? (
        (datos.medidas ?? []).length === 0 ? (
          <p className="compartido-tarjeta">{t.sinRegistros}</p>
        ) : (
          <section className="compartido-tarjeta">
            <h2>{t.medidasTitulo}</h2>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.fecha}</th>
                  <th scope="col">{t.peso}</th>
                  <th scope="col">{t.grasa}</th>
                  <th scope="col">{t.cintura}</th>
                  <th scope="col">{t.cadera}</th>
                  <th scope="col">{t.brazo}</th>
                  <th scope="col">{t.pierna}</th>
                </tr>
              </thead>
              <tbody>
                {(datos.medidas ?? []).map((m) => (
                  <tr key={m.fecha}>
                    <td>{diaCorto(m.fecha)}</td>
                    <td>{m.pesoKg === null ? "—" : `${numero(m.pesoKg)} kg`}</td>
                    <td>{m.grasaPct === null ? "—" : numero(m.grasaPct)}</td>
                    <td>{m.cinturaCm === null ? "—" : `${numero(m.cinturaCm)} cm`}</td>
                    <td>{m.caderaCm === null ? "—" : `${numero(m.caderaCm)} cm`}</td>
                    <td>{m.brazoCm === null ? "—" : `${numero(m.brazoCm)} cm`}</td>
                    <td>{m.piernaCm === null ? "—" : `${numero(m.piernaCm)} cm`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )
      ) : null}

      {pestana === "fotos_progreso" ? (
        (datos.fotosProgreso ?? []).length === 0 ? (
          <p className="compartido-tarjeta">{t.sinRegistros}</p>
        ) : (
          <>
            {[...new Set((datos.fotosProgreso ?? []).map((f) => f.fecha))].map((fecha) => (
              <section key={fecha} className="compartido-tarjeta">
                <h3>{t.fotosProgresoTitulo(diaCorto(fecha))}</h3>
                <div className="compartido-fotos">
                  {(datos.fotosProgreso ?? [])
                    .filter((f) => f.fecha === fecha && fotosProgreso[f.ruta])
                    .map((f) => (
                      // Dirección firmada de vida corta: el optimizador de Next la guardaría más tiempo.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={f.ruta}
                        src={fotosProgreso[f.ruta]}
                        alt={f.pose ?? tc.foto}
                        loading="lazy"
                      />
                    ))}
                </div>
              </section>
            ))}
            <p className="texto-tenue">{t.fotosVencen}</p>
          </>
        )
      ) : null}

      {pestana === "metas" ? <Metas datos={datos} accesoId={accesoId} nombre={nombre} /> : null}

      <p className="texto-tenue">{t.pie}</p>
    </>
  );
}
