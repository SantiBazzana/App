import {
  grillaDeHorarios,
  porcentaje,
  porSocio,
  resumenDeLaSemanaPasada,
  type MetricasDelGimnasio,
  type SemanaDeUso,
} from "@app/shared";
import Link from "next/link";
import { textos } from "@/i18n/es-AR";
import { numero } from "@/lib/panel/desafios-formato";
import { conSigno, diaMes, escalaDelEje, franja } from "@/lib/panel/metricas-formato";
import { Icono } from "./Icono";

/**
 * Pantalla de uso (C-42, mockups 1 y 2): números, gráficos de servidor en SVG y CSS con tokens, y
 * la tabla de cada gráfico. Sin librería de gráficos.
 */

const t = textos.panel.metricas;

function Numero(props: { titulo: string; valor: string | null; detalle: string; href?: string }) {
  const contenido = (
    <>
      <span>{props.titulo}</span>
      <b className={props.valor === null ? "met-sin-dato" : undefined}>{props.valor ?? t.sinDatos}</b>
      <span>{props.detalle}</span>
    </>
  );
  return props.href ? (
    <Link className="kpi" href={props.href}>
      {contenido}
    </Link>
  ) : (
    <div className="kpi">{contenido}</div>
  );
}

export function NumerosDeUso({ m, hrefRiesgo }: { m: MetricasDelGimnasio; hrefRiesgo: string }) {
  const semana = resumenDeLaSemanaPasada(m.semanas);
  const a90 = m.retencion.find((r) => r.dias === 90);
  const retenidos = a90?.retenidos ?? null;
  const detalleDe = (partes: (string | null)[]) => partes.filter(Boolean).join(" · ");
  return (
    <div className="kpis">
      <Numero
        titulo={t.activos}
        valor={semana ? numero(semana.activos) : null}
        detalle={
          semana
            ? detalleDe([
                semana.porcentajeActivos === null ? null : t.activosDetalle(semana.porcentajeActivos, numero(semana.socios)),
                semana.diferenciaActivos === null ? null : conSigno(semana.diferenciaActivos),
              ])
            : t.sinSemanaCompleta
        }
      />
      <Numero
        titulo={t.entrenamientos}
        valor={semana ? numero(semana.entrenamientos) : null}
        detalle={
          semana
            ? detalleDe([
                semana.entrenamientosPorSocio === null ? null : t.porSocioActivo(numero(semana.entrenamientosPorSocio)),
                semana.diferenciaEntrenamientos === null ? null : conSigno(semana.diferenciaEntrenamientos),
              ])
            : t.sinSemanaCompleta
        }
      />
      <Numero
        titulo={t.retencion90}
        valor={a90 && retenidos !== null ? `${porcentaje(retenidos, a90.grupo)} %` : null}
        detalle={
          a90 && retenidos !== null
            ? t.retenidos(numero(retenidos), numero(a90.grupo))
            : a90 && a90.grupo > 0
              ? t.pocasAltasDe(90)
              : t.sinAltasDe(90)
        }
      />
      <Numero titulo={t.enRiesgo} valor={numero(m.enRiesgo)} detalle={t.enRiesgoDetalle(m.umbral)} href={hrefRiesgo} />
    </div>
  );
}

const IZQ = 40;
const DER = 512;
const ARRIBA = 20;
const BASE = 170;

function BarrasPorSemana({ semanas, valor, titulo }: { semanas: SemanaDeUso[]; valor: (s: SemanaDeUso) => number; titulo: string }) {
  const marcas = escalaDelEje(Math.max(0, ...semanas.map(valor)));
  const maximo = marcas.at(-1) ?? 4;
  const paso = (DER - IZQ) / Math.max(semanas.length, 1);
  const ancho = Math.min(24, paso - 6);
  const y = (v: number) => BASE - (v / maximo) * (BASE - ARRIBA);
  return (
    <svg className="met-chart" viewBox="0 0 520 200" role="img" aria-label={titulo}>
      {marcas.map((v) => (
        <g key={v}>
          <line className="grid-l" x1={IZQ} x2={DER} y1={y(v)} y2={y(v)} />
          <text className="axis" x={IZQ - 6} y={y(v) + 4} textAnchor="end">
            {numero(v)}
          </text>
        </g>
      ))}
      {semanas.map((s, i) => {
        const v = valor(s);
        const x = IZQ + i * paso + (paso - ancho) / 2;
        const centro = x + ancho / 2;
        const radio = Math.min(4, BASE - y(v));
        return (
          <g key={s.lunes}>
            {v > 0 ? (
              <path
                className={i === semanas.length - 1 ? "bar curso" : "bar"}
                d={`M${x} ${BASE}V${y(v) + radio}q0 ${-radio} ${radio} ${-radio}h${ancho - 2 * radio}q${radio} 0 ${radio} ${radio}V${BASE}z`}
              >
                <title>{t.barra(diaMes(s.lunes), numero(v))}</title>
              </path>
            ) : null}
            {i % 2 === 1 ? (
              <text className="axis" x={centro} y={BASE + 18} textAnchor="middle">
                {diaMes(s.lunes)}
              </text>
            ) : null}
            {i === semanas.length - 2 ? (
              <text className="tip" x={centro} y={y(v) - 7} textAnchor="middle">
                {numero(v)}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

function TablaPorSemana(props: { semanas: SemanaDeUso[]; columnas: [string, string]; celdas: (s: SemanaDeUso) => [string, string] }) {
  return (
    <details className="met-tabla-de">
      <summary>
        <Icono nombre="flecha" />
        {t.verTabla}
      </summary>
      <table className="met-tabla">
        <thead>
          <tr>
            <th scope="col">{t.semanaDel}</th>
            {props.columnas.map((c) => (
              <th key={c} scope="col" className="der">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...props.semanas].reverse().map((s, i) => {
            const [a, b] = props.celdas(s);
            return (
              <tr key={s.lunes}>
                <th scope="row" className="num">
                  {i === 0 ? t.semanaEnCurso(diaMes(s.lunes)) : diaMes(s.lunes)}
                </th>
                <td className="der num">{a}</td>
                <td className="der num">{b}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </details>
  );
}

const oGuion = (v: number | null, sufijo = "") => (v === null ? "—" : `${numero(v)}${sufijo}`);

export function GraficosPorSemana({ semanas }: { semanas: SemanaDeUso[] }) {
  const enCurso = (
    <span className="met-clave">
      <i aria-hidden="true" />
      {t.enCurso}
    </span>
  );
  return (
    <div className="met-graficos">
      <section className="caja">
        <h2>{t.graficoActivos}</h2>
        <p className="muted sm">{t.graficoActivosBajada}</p>
        <BarrasPorSemana semanas={semanas} valor={(s) => s.activos} titulo={t.graficoActivos} />
        {enCurso}
        <TablaPorSemana
          semanas={semanas}
          columnas={[t.columnaActivos, t.columnaDelTotal]}
          celdas={(s) => [numero(s.activos), oGuion(porcentaje(s.activos, s.socios), " %")]}
        />
      </section>
      <section className="caja">
        <h2>{t.graficoEntrenamientos}</h2>
        <p className="muted sm">{t.graficoEntrenamientosBajada}</p>
        <BarrasPorSemana semanas={semanas} valor={(s) => s.entrenamientos} titulo={t.graficoEntrenamientos} />
        {enCurso}
        <TablaPorSemana
          semanas={semanas}
          columnas={[t.columnaEntrenamientos, t.columnaPorSocio]}
          celdas={(s) => [numero(s.entrenamientos), oGuion(porSocio(s.entrenamientos, s.activos))]}
        />
      </section>
    </div>
  );
}

export function HorariosPico({ m }: { m: MetricasDelGimnasio }) {
  const grilla = grillaDeHorarios(m.horarios, m.semanasDeHorarios);
  return (
    <section className="caja">
      <h2>{t.horarios}</h2>
      {grilla ? (
        <>
          <p className="muted sm met-bajada">
            {t.horarioMasUsado} <b>{t.horarioPico(t.diasLargos[grilla.pico.dia - 1] ?? "", franja(grilla.pico.franja))}</b>. {t.promedioDe(m.semanasDeHorarios)}
          </p>
          <table className="met-calor">
            <caption className="solo-lector">{t.horariosTitulo}</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="solo-lector">{t.horario}</span>
                </th>
                {t.dias.map((d) => (
                  <th key={d} scope="col">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grilla.filas.map((f) => (
                <tr key={f.franja}>
                  <th scope="row">{franja(f.franja)}</th>
                  {f.celdas.map((c) => (
                    <td key={c.dia} className={`c${c.nivel}`}>
                      {numero(c.promedio)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted xs met-nota">{t.horariosNota}</p>
        </>
      ) : (
        <p className="muted sm met-bajada">{t.horariosVacio}</p>
      )}
    </section>
  );
}

export function Retencion({ m }: { m: MetricasDelGimnasio }) {
  return (
    <section className="caja">
      <h2>{t.retencion}</h2>
      <p className="muted sm met-bajada">{t.retencionBajada}</p>
      <dl className="met-retencion">
        {m.retencion.map((r) => {
          const p = r.retenidos === null ? null : porcentaje(r.retenidos, r.grupo);
          return (
            <div key={r.dias}>
              <dt>{t.plazo(r.dias)}</dt>
              {p === null || r.retenidos === null ? (
                <dd className="muted sm">{t.sinDatosTodavia}</dd>
              ) : (
                <>
                  <dd className="met-pista" aria-hidden="true">
                    <i style={{ width: `${p}%` }} />
                  </dd>
                  <dd className="met-det">
                    <b>{p} %</b> · {t.retenidos(numero(r.retenidos), numero(r.grupo))}
                  </dd>
                </>
              )}
            </div>
          );
        })}
      </dl>
      <p className="muted xs met-nota">{t.retencionNota}</p>
    </section>
  );
}
