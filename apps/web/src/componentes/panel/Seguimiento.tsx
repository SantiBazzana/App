import { etiquetas, estimar1RM, kilosEfectivos, mejorSerie, type SerieParaMetricas, type TipoEjercicio } from "@app/shared";
import Link from "next/link";
import type { ReactNode } from "react";
import { textos } from "@/i18n/es-AR";
import { diaCorto, duracion, kg, metros, numero, numeroDeEje } from "@/lib/panel/formato-seguimiento";
import {
  bloquesDeEjercicios,
  escribirCursor,
  indicadoresDeActividad,
  PERIODOS,
  type Cursor,
  type DetalleDeEntrenamiento,
  type EjercicioDelDetalle,
  type FichaDelSocio,
  type Periodo,
  type SerieDelDetalle,
} from "@/lib/panel/seguimiento";
import type { EjercicioVisible, EntrenamientoVisible, ProgresoDeEjercicio } from "@app/shared";
import { Barras, Linea } from "./Graficos";
import { Icono, type NombreIcono } from "./Icono";

/**
 * Piezas de servidor del seguimiento del entrenador (C-40, mockups 1 a 9). Solo tokens (panel.css);
 * los textos vienen de i18n. Nunca muestran foto, récords personales, medidas ni nutrición.
 */

const t = textos.panel.seguimiento;

export const rutaDeFicha = (slug: string, socio: string) => `/panel/${slug}/socios/${socio}`;
export const rutaDeEntrenamiento = (slug: string, socio: string, id: string) => `${rutaDeFicha(slug, socio)}/entrenamientos/${id}`;

export function Migas({ items }: { items: { texto: string; href?: string }[] }) {
  return (
    <nav className="migas" aria-label={t.migaSocios}>
      {items.map((m, i) => (
        <span key={m.texto + i} className="seg-miga">
          {i > 0 ? <Icono nombre="der" /> : null}
          {m.href ? <Link href={m.href}>{m.texto}</Link> : <span aria-current="page">{m.texto}</span>}
        </span>
      ))}
    </nav>
  );
}

export function EstadoTarjeta(props: { icono: NombreIcono; acento?: boolean; titulo: string; texto: string; children?: ReactNode }) {
  return (
    <div className="caja seg-estado">
      <span className={props.acento ? "seg-estado-ic acento" : "seg-estado-ic"}>
        <Icono nombre={props.icono} />
      </span>
      <h2>{props.titulo}</h2>
      <p>{props.texto}</p>
      {props.children}
    </div>
  );
}

/** Estado 8: no comparte, es de otra sede, o quien mira no es su entrenador. */
export function NoComparte({ slug }: { slug: string }) {
  return (
    <>
      <Migas items={[{ texto: t.migaSocios, href: `/panel/${slug}/socios` }]} />
      <EstadoTarjeta icono="candado" titulo={t.noComparteTitulo} texto={t.noComparteTexto}>
        <Link className="btn btn-secundario" href={`/panel/${slug}/socios`}>
          <Icono nombre="izq" />
          {t.volverASocios}
        </Link>
      </EstadoTarjeta>
    </>
  );
}

export function FichaCabecera({ ficha, ahoraTexto }: { ficha: FichaDelSocio; ahoraTexto: string | null }) {
  const bajada = [ficha.sedes.join(", "), ahoraTexto ? t.ultimoVisible(ahoraTexto) : t.sinVisibles].filter(Boolean).join(" · ");
  return (
    <div className="seg-ficha-cab">
      <span className="avatar grande" aria-hidden="true">
        {ficha.iniciales}
      </span>
      <div className="seg-ficha-txt">
        <h1>{ficha.nombre}</h1>
        <p className="muted sm">{bajada}</p>
      </div>
      <span className="seg-privacidad">
        <Icono nombre="candado" />
        {t.privacidad(ficha.nombreCorto)}
      </span>
    </div>
  );
}

// Actividad (mockup 2) ---------------------------------------------------------

function Kpi({ etiqueta, valor, unidad }: { etiqueta: string; valor: string; unidad?: string }) {
  return (
    <div className="kpi">
      <small className="xs muted">{etiqueta}</small>
      <b className="num">
        {valor}
        {unidad ? <span className="seg-unidad">{unidad}</span> : null}
      </b>
    </div>
  );
}

export function Actividad(props: {
  slug: string;
  ficha: FichaDelSocio;
  filas: EntrenamientoVisible[];
  siguiente: Cursor | null;
  primeraPagina: boolean;
}) {
  const { ficha } = props;
  const k = indicadoresDeActividad(ficha);
  const etiquetasSemanas = ficha.semanas.map((s) => {
    const [, mes, dia] = s.lunes.split("-");
    return `${Number(dia)}/${Number(mes)}`;
  });
  const href = (c: Cursor | null) => `${rutaDeFicha(props.slug, ficha.usuarioId)}${c ? `?antes=${encodeURIComponent(escribirCursor(c))}` : ""}`;
  return (
    <>
      <div className="kpis seg-kpis">
        <Kpi etiqueta={t.kpis.estaSemana} valor={numero(k.estaSemana)} unidad={t.kpis.entrenamientos} />
        <Kpi etiqueta={t.kpis.promedio} valor={numero(k.promedioSemanal)} unidad={t.kpis.entrenamientos} />
        <Kpi etiqueta={t.kpis.volumen} valor={numero(k.volumenEstaSemana)} unidad="kg" />
        <Kpi etiqueta={t.kpis.total} valor={numero(k.totalVisibles)} />
      </div>
      <div className="seg-graficos">
        <div className="caja">
          <h3 className="sm">{t.graficoEntrenamientos}</h3>
          <p className="xs muted">{t.ultimas12}</p>
          <div className="seg-grafico">
            <Barras
              valores={ficha.semanas.map((s) => s.entrenamientos)}
              etiquetas={etiquetasSemanas}
              aria={t.graficoEntrenamientosAria(k.estaSemana)}
              formatoEje={numero}
              formatoValor={numero}
            />
          </div>
        </div>
        <div className="caja">
          <h3 className="sm">{t.graficoVolumen}</h3>
          <p className="xs muted">{t.sinCalentamiento}</p>
          <div className="seg-grafico">
            <Barras
              valores={ficha.semanas.map((s) => s.volumenKg)}
              etiquetas={etiquetasSemanas}
              aria={t.graficoVolumenAria(kg(k.volumenEstaSemana))}
              formatoEje={numeroDeEje}
              formatoValor={kg}
            />
          </div>
        </div>
      </div>
      <div className="seccion-cab">
        <h2>{t.listaTitulo}</h2>
        <span className="xs muted">{t.listaOrden}</span>
      </div>
      <div className="caja seg-tabla-caja">
        <table className="tabla seg-tabla">
          <caption className="solo-lector">{t.listaTitulo}</caption>
          <thead>
            <tr>
              <th scope="col">{t.columnas.entrenamiento}</th>
              <th scope="col">{t.columnas.fecha}</th>
              <th scope="col" className="ocultar-movil">
                {t.columnas.duracion}
              </th>
              <th scope="col" className="der">
                {t.columnas.volumen}
              </th>
              <th scope="col" className="der ocultar-movil">
                {t.columnas.series}
              </th>
              <th scope="col" className="ocultar-movil">
                {t.columnas.comentarios}
              </th>
            </tr>
          </thead>
          <tbody>
            {props.filas.map((e) => (
              <tr key={e.id} className="seg-fila-enlace">
                <td data-etiqueta={t.columnas.entrenamiento}>
                  <Link className="seg-enlace-fila" href={rutaDeEntrenamiento(props.slug, ficha.usuarioId, e.id)} aria-label={t.abrirEntrenamiento(e.titulo)}>
                    <b>{e.titulo}</b>
                  </Link>
                </td>
                <td data-etiqueta={t.columnas.fecha}>{diaCorto(e.inicio, ficha.zonaHoraria)}</td>
                <td data-etiqueta={t.columnas.duracion} className="num ocultar-movil">
                  {duracion(e.duracionS)}
                </td>
                <td data-etiqueta={t.columnas.volumen} className="der num">
                  {kg(e.volumenKg)}
                </td>
                <td data-etiqueta={t.columnas.series} className="der num ocultar-movil">
                  {e.seriesTotal}
                </td>
                <td data-etiqueta={t.columnas.comentarios} className="ocultar-movil">
                  {e.comentarios > 0 ? <span className="insignia i-neutra">{e.comentarios}</span> : <span className="muted">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pie-tabla">
          <span className="sm muted">{t.mostrando(props.filas.length, ficha.resumen.totalVisibles)}</span>
          <span className="grupo-botones">
            {props.primeraPagina ? null : (
              <Link className="btn btn-fantasma btn-chico" href={href(null)}>
                {t.volverAlPrincipio}
              </Link>
            )}
            {props.siguiente ? (
              <Link className="btn btn-secundario btn-chico" href={href(props.siguiente)}>
                {t.verMas}
              </Link>
            ) : null}
          </span>
        </div>
      </div>
    </>
  );
}

// Progreso (mockup 3) ----------------------------------------------------------

export type Metrica = "unoRm" | "peso";

export function Progreso(props: {
  slug: string;
  ficha: FichaDelSocio;
  ejercicios: EjercicioVisible[];
  elegido: EjercicioVisible | null;
  progreso: ProgresoDeEjercicio;
  periodo: Periodo;
  metrica: Metrica;
}) {
  const tp = t.progreso;
  const base = rutaDeFicha(props.slug, props.ficha.usuarioId);
  if (!props.elegido) return <EstadoTarjeta icono="metricas" titulo={tp.sinEjercicios} texto={t.privacidad(props.ficha.nombreCorto)} />;
  const url = (cambios: Partial<{ periodo: Periodo; metrica: Metrica }>) => {
    const q = new URLSearchParams({
      pestana: "progreso",
      ejercicio: props.elegido?.ejercicioId ?? "",
      periodo: cambios.periodo ?? props.periodo,
      metrica: cambios.metrica ?? props.metrica,
    });
    return `${base}?${q.toString()}`;
  };
  const puntos = props.progreso.puntos
    .map((p) => ({ etiqueta: diaCorto(p.inicio, props.ficha.zonaHoraria).split(" ")[1] ?? "", valor: props.metrica === "unoRm" ? p.mejor1RM : p.mejorPesoKg }))
    .filter((p): p is { etiqueta: string; valor: number } => p.valor != null);
  const sinPeso = props.progreso.puntos.length > 0 && props.progreso.mejorPeso == null;
  return (
    <>
      <form className="filtros" action={base}>
        <input type="hidden" name="pestana" value="progreso" />
        <input type="hidden" name="periodo" value={props.periodo} />
        <input type="hidden" name="metrica" value={props.metrica} />
        <label className="solo-lector" htmlFor="seg-ejercicio">
          {tp.ejercicio}
        </label>
        <select id="seg-ejercicio" className="control control-filtro seg-select" name="ejercicio" defaultValue={props.elegido.ejercicioId}>
          {props.ejercicios.map((e) => (
            <option key={e.ejercicioId} value={e.ejercicioId}>
              {e.nombre}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-secundario btn-chico">
          {tp.ver}
        </button>
        <nav className="seg-segmento" aria-label={tp.periodo}>
          {(Object.keys(PERIODOS) as Periodo[]).map((p) => (
            <Link key={p} href={url({ periodo: p })} aria-current={p === props.periodo ? "page" : undefined}>
              {tp.periodos[p]}
            </Link>
          ))}
        </nav>
      </form>
      <div className="seg-prog">
        <div className="caja">
          <div className="seccion-cab">
            <h3 className="sm">{props.metrica === "unoRm" ? tp.tituloUnoRm : tp.tituloPeso}</h3>
            <nav className="seg-segmento" aria-label={tp.metrica}>
              {(["unoRm", "peso"] as const).map((m) => (
                <Link key={m} href={url({ metrica: m })} aria-current={m === props.metrica ? "page" : undefined}>
                  {tp.metricas[m]}
                </Link>
              ))}
            </nav>
          </div>
          <p className="xs muted">{tp.explicacion}</p>
          <div className="seg-grafico">
            {puntos.length > 0 ? (
              <Linea puntos={puntos} aria={tp.aria(props.elegido.nombre, puntos.length)} formato={kg} />
            ) : (
              <p className="sm muted">{sinPeso ? tp.sinPeso : tp.sinSesiones}</p>
            )}
          </div>
        </div>
        <div className="caja">
          <h3 className="sm seg-mejores-tit">{tp.mejores}</h3>
          <div className="seg-mejores">
            <Mejor etiqueta={tp.mejorUnoRm} valor={props.progreso.mejor1RM?.valor} fecha={props.progreso.mejor1RM?.inicio} zona={props.ficha.zonaHoraria} />
            <Mejor etiqueta={tp.mejorPeso} valor={props.progreso.mejorPeso?.valor} fecha={props.progreso.mejorPeso?.inicio} zona={props.ficha.zonaHoraria} />
          </div>
          <div className="nota nota-info seg-aviso">
            <Icono nombre="info" />
            <span>{tp.aviso(props.ficha.nombreCorto)}</span>
          </div>
        </div>
      </div>
    </>
  );
}

function Mejor({ etiqueta, valor, fecha, zona }: { etiqueta: string; valor: number | undefined; fecha: string | undefined; zona: string }) {
  return (
    <div className="seg-mejor">
      <span className="seg-trofeo">
        <Icono nombre="desafios" />
      </span>
      <div>
        <small className="xs muted">{etiqueta}</small>
        <b className="num">{valor != null ? kg(valor) : "—"}</b>
        {fecha ? <small className="xs muted">{diaCorto(fecha, zona)}</small> : null}
      </div>
    </div>
  );
}

// Detalle (mockup 4) -----------------------------------------------------------

const POR_DURACION: ReadonlySet<TipoEjercicio> = new Set(["duracion", "duracion_peso"]);
const POR_DISTANCIA: ReadonlySet<TipoEjercicio> = new Set(["distancia_duracion", "peso_distancia"]);
const CON_PESO: ReadonlySet<TipoEjercicio> = new Set(["peso_reps", "peso_corporal_lastre", "peso_corporal_asistido", "duracion_peso", "peso_distancia"]);

function TipoDeSerie({ s, normal }: { s: SerieDelDetalle; normal: number }) {
  const td = t.detalle;
  const clase = { calentamiento: "cal", fallo: "fallo", drop: "drop", normal: "" }[s.tipoSerie];
  const texto = s.tipoSerie === "normal" ? String(normal) : td.tiposCortos[s.tipoSerie];
  return (
    <span className={`seg-tipo ${clase}`} title={td.tiposLargos[s.tipoSerie]}>
      <span aria-hidden="true">{texto}</span>
      <span className="solo-lector">{s.tipoSerie === "normal" ? `${td.tiposLargos.normal} ${normal}` : td.tiposLargos[s.tipoSerie]}</span>
    </span>
  );
}

function unoRmDeSerie(tipo: TipoEjercicio, s: SerieDelDetalle, pesoCorporalKg: number | null): number | null {
  if (s.tipoSerie === "calentamiento" || !s.reps || POR_DURACION.has(tipo) || POR_DISTANCIA.has(tipo)) return null;
  const k = kilosEfectivos(tipo, s, pesoCorporalKg);
  return k.tipo === "kilos" ? estimar1RM(k.kg, s.reps) : null;
}

function SeriesDeEjercicio({ e, pesoCorporalKg }: { e: EjercicioDelDetalle; pesoCorporalKg: number | null }) {
  const c = t.detalle.columnas;
  if (e.series.length === 0) return <p className="sm muted seg-ej-nota">{t.detalle.sinSeries}</p>;
  const mejor = mejorSerie(e.tipo, [{ inicio: "", pesoCorporalKg, series: e.series as readonly SerieParaMetricas[] }])?.serie;
  const duracionTipo = POR_DURACION.has(e.tipo);
  const distanciaTipo = POR_DISTANCIA.has(e.tipo);
  const conPeso = CON_PESO.has(e.tipo);
  const conReps = !duracionTipo && !distanciaTipo;
  // Número de cada serie sin contar el calentamiento (1, 2, F, D… como en la app).
  const numeros = e.series.reduce<number[]>((acc, s) => [...acc, (acc.at(-1) ?? 0) + (s.tipoSerie === "calentamiento" ? 0 : 1)], []);
  return (
    <table className="tabla seg-series">
      <thead>
        <tr>
          <th scope="col">{c.serie}</th>
          {conPeso ? <th scope="col">{c.peso}</th> : null}
          {conReps ? <th scope="col">{c.reps}</th> : null}
          {distanciaTipo ? <th scope="col">{c.distancia}</th> : null}
          {duracionTipo || distanciaTipo ? <th scope="col">{c.duracion}</th> : null}
          {conReps ? <th scope="col">{c.rpe}</th> : null}
          {conReps ? (
            <th scope="col" className="der">
              {c.unoRm}
            </th>
          ) : null}
        </tr>
      </thead>
      <tbody>
        {e.series.map((s, i) => {
          const unoRm = unoRmDeSerie(e.tipo, s, pesoCorporalKg);
          const esMejor = s === mejor && unoRm != null;
          return (
            <tr key={s.numero} className={esMejor ? "seg-mejor-serie" : undefined}>
              <td data-etiqueta={c.serie}>
                <TipoDeSerie s={s} normal={numeros[i] ?? 0} />
              </td>
              {conPeso ? (
                <td data-etiqueta={c.peso} className="num">
                  {s.pesoKg != null ? kg(s.pesoKg) : "—"}
                </td>
              ) : null}
              {conReps ? (
                <td data-etiqueta={c.reps} className="num">
                  {s.reps ?? "—"}
                </td>
              ) : null}
              {distanciaTipo ? (
                <td data-etiqueta={c.distancia} className="num">
                  {s.distanciaM != null ? metros(s.distanciaM) : "—"}
                </td>
              ) : null}
              {duracionTipo || distanciaTipo ? (
                <td data-etiqueta={c.duracion} className="num">
                  {s.duracionS != null ? duracion(s.duracionS) : "—"}
                </td>
              ) : null}
              {conReps ? (
                <td data-etiqueta={c.rpe} className={s.rpe != null ? "num" : "muted"}>
                  {s.rpe != null ? numero(s.rpe) : "—"}
                </td>
              ) : null}
              {conReps ? (
                <td data-etiqueta={c.unoRm} className={unoRm != null ? "der num" : "der muted"}>
                  {unoRm == null ? "—" : esMejor ? <b>{kg(unoRm)}</b> : kg(unoRm)}
                </td>
              ) : null}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function CabeceraDeEjercicio({ e }: { e: EjercicioDelDetalle }) {
  return (
    <div className="seg-ej-cab">
      <span className="marcador" aria-hidden="true">
        {e.nombre.slice(0, 1).toLocaleUpperCase("es")}
      </span>
      <div>
        <b>{e.nombre}</b>
        <span className="xs muted">
          {etiquetas.musculo[e.musculo]} · {etiquetas.equipamiento[e.equipamiento]}
        </span>
      </div>
    </div>
  );
}

export function EjerciciosDelEntrenamiento({ detalle }: { detalle: DetalleDeEntrenamiento }) {
  return (
    <>
      {bloquesDeEjercicios(detalle.ejercicios).map((b) => (
        <section key={b.ejercicios[0]?.id} className={b.superserie ? "seg-bloque superserie" : "seg-bloque"}>
          {b.superserie ? <div className="superserie-cab">{t.detalle.superserie}</div> : null}
          {b.ejercicios.map((e) => (
            <div key={e.id} className="seg-ej">
              <CabeceraDeEjercicio e={e} />
              <SeriesDeEjercicio e={e} pesoCorporalKg={detalle.pesoCorporalKg} />
              {e.nota ? <p className="seg-ej-nota">«{e.nota}»</p> : null}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}
