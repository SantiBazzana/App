import { etiquetas, type Informe as DatosInforme } from "@app/shared";
import { textos } from "@/i18n/es-AR";
import { diaConSemana, diaCorto, diaLargo, numero, textoDeSerie } from "@/lib/compartido/formato";
import type { EnlaceParaVer } from "@/lib/compartido/servicio";
import { estiloDeMarca } from "@/lib/panel/marca";

const t = textos.compartido;

export function Dia({
  dia,
  fotos,
}: {
  dia: DatosInforme["dias"][number];
  fotos: Record<string, string>;
}) {
  const metaAgua = dia.meta?.aguaMl;
  return (
    <article className="compartido-tarjeta">
      <div className="compartido-fila">
        <h3>{diaConSemana(dia.fecha)}</h3>
        {dia.comidas.length > 0 ? (
          <span>
            {t.totales(
              numero(dia.total.kcal),
              numero(dia.total.proteinasG),
              numero(dia.total.carbohidratosG),
              numero(dia.total.grasasG),
            )}
          </span>
        ) : null}
      </div>
      {dia.meta ? (
        <p className="texto-tenue">{t.meta(numero(dia.meta.kcal), numero(dia.meta.proteinasG))}</p>
      ) : null}
      {dia.aguaMl > 0 ? (
        <p className="texto-tenue">
          {metaAgua
            ? t.aguaConMeta(numero(dia.aguaMl), numero(metaAgua))
            : t.agua(numero(dia.aguaMl))}
        </p>
      ) : null}
      {dia.comidas.map((comida, i) => (
        <table key={i}>
          <thead>
            <tr>
              <th scope="col">{comida.momentoNombre ?? etiquetas.momentoComida[comida.momento]}</th>
              <th scope="col">{t.gramos}</th>
              <th scope="col">{t.kcal}</th>
              <th scope="col">{t.p}</th>
              <th scope="col">{t.c}</th>
              <th scope="col">{t.gr}</th>
            </tr>
          </thead>
          <tbody>
            {comida.items.map((item, j) => (
              <tr key={j}>
                <td>{item.nombre}</td>
                <td>{item.gramos === null ? "—" : numero(item.gramos)}</td>
                <td>{numero(item.kcal)}</td>
                <td>{numero(item.proteinasG)}</td>
                <td>{numero(item.carbohidratosG)}</td>
                <td>{numero(item.grasasG)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      {dia.fotos.length > 0 ? (
        <div className="compartido-fotos">
          {dia.fotos.map((ruta) =>
            fotos[ruta] ? (
              // Dirección firmada de vida corta: el optimizador de Next la guardaría más tiempo.
              // eslint-disable-next-line @next/next/no-img-element
              <img key={ruta} src={fotos[ruta]} alt={t.foto} loading="lazy" />
            ) : null,
          )}
        </div>
      ) : null}
    </article>
  );
}

export function Entreno({ e }: { e: DatosInforme["entrenamientos"][number] }) {
  return (
    <article className="compartido-tarjeta">
      <div className="compartido-fila">
        <h3>
          {diaConSemana(e.fecha)} · {e.titulo}
        </h3>
        <span>
          {t.resumenEntreno(
            e.duracionS === null ? null : numero(Math.round(e.duracionS / 60)),
            numero(e.volumenKg),
          )}
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">{t.ejercicio}</th>
            <th scope="col">{t.series}</th>
            <th scope="col">{t.mejorSerie}</th>
          </tr>
        </thead>
        <tbody>
          {e.ejercicios.map((ej, j) => (
            <tr key={j}>
              <td>{ej.nombre}</td>
              <td>{ej.series}</td>
              <td>{textoDeSerie(ej.mejor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}

export function Informe({ enlace }: { enlace: Extract<EnlaceParaVer, { estado: "ok" }> }) {
  const { datos, informe, marca, fotos } = enlace;
  const izquierda = informe.dias.length > 0 || informe.entrenamientos.length > 0;
  return (
    <div style={{ ...estiloDeMarca(marca.colorAcento, "oscuro"), display: "contents" }}>
      <header>
        <p className="tutor-gimnasio">{t.soloLectura(marca.nombreApp ?? marca.nombreCadena)}</p>
        <h1>{t.titulo(datos.nombre)}</h1>
        <p className="texto-tenue">
          {t.rango(
            diaCorto(datos.desde),
            diaLargo(datos.hasta),
            diaCorto(datos.venceEn.slice(0, 10)),
          )}
        </p>
      </header>

      {informe.sinDatos ? <p className="compartido-tarjeta">{t.sinDatos}</p> : null}

      <div className="compartido-columnas">
        {izquierda ? (
          <div>
            {informe.dias.length > 0 ? <h2>{t.comidas}</h2> : null}
            {informe.dias.map((dia) => (
              <Dia key={dia.fecha} dia={dia} fotos={fotos} />
            ))}
            {informe.entrenamientos.length > 0 ? <h2>{t.entrenamientos}</h2> : null}
            {informe.entrenamientos.map((e, i) => (
              <Entreno key={i} e={e} />
            ))}
          </div>
        ) : null}

        {informe.promedio || informe.peso.length > 0 ? (
          <div>
            {informe.promedio ? (
              <section className="compartido-tarjeta">
                <h2>{t.promedio}</h2>
                <div className="compartido-fila">
                  <span>{t.energia}</span>
                  <b>{`${numero(informe.promedio.kcal)} ${t.kcal}`}</b>
                </div>
                <div className="compartido-fila">
                  <span>{t.proteinas}</span>
                  <b>{`${numero(informe.promedio.proteinasG)} ${t.gramos}`}</b>
                </div>
                <div className="compartido-fila">
                  <span>{t.diasConRegistro}</span>
                  <b>{t.deDias(informe.promedio.diasConRegistro, informe.promedio.diasDelRango)}</b>
                </div>
              </section>
            ) : null}
            {informe.peso.length > 0 ? (
              <section className="compartido-tarjeta">
                <h2>{t.peso}</h2>
                {informe.peso.map((p) => (
                  <div key={p.fecha} className="compartido-fila">
                    <span>{diaCorto(p.fecha)}</span>
                    <b>{`${numero(p.kg)} kg`}</b>
                  </div>
                ))}
              </section>
            ) : null}
          </div>
        ) : null}
      </div>

      {informe.sinDatos ? null : <p className="texto-tenue">{t.pie}</p>}
    </div>
  );
}
