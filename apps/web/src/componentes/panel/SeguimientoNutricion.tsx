import type { FichaNutricion, SeccionNutricionista } from "@app/shared";
import { habilitarDeficitAccion } from "@/app/(panel)/panel/[cadena]/nutricion/acciones";
import { Insignia } from "@/componentes/panel/Base";
import { Dialogo, FormDialogo } from "@/componentes/panel/Dialogo";
import { Linea } from "@/componentes/panel/Graficos";
import { Icono } from "@/componentes/panel/Icono";
import { textos } from "@/i18n/es-AR";
import { diaYMes } from "@/lib/panel/nutricion-formato";
import { columnasDeMedidas, queComparte, resumenDePeso, type ColumnaDeMedida } from "@/lib/panel/nutricion-seguimiento";

/** C-55b: lo que el socio comparte de más y «bajar grasa» de un menor (mockups 1 a 5). */

const tf = textos.panel.nutricion.ficha;
type Ficha = Extract<FichaNutricion, { resultado: "OK" }>;

const decimal = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

export function NoComparte({ texto }: { texto: string }) {
  return (
    <p className="nutri-no">
      <Icono nombre="candado" />
      {texto}
    </p>
  );
}

export function Peso({ peso, dias }: { peso: NonNullable<Ficha["peso"]>; dias: number }) {
  const r = resumenDePeso(peso);
  return (
    <section className="caja">
      <div className="caja-cab">
        <h2>{tf.peso.titulo}</h2>
        <span className="sm muted">{tf.ultimos(dias)}</span>
      </div>
      {r ? (
        <>
          <p>
            <b className="num">{tf.peso.kg(decimal(r.ultimo))}</b>
            {r.cambio === null ? null : <span className="sm muted num"> {`${r.cambio > 0 ? "+" : ""}${tf.peso.kg(decimal(r.cambio))}`}</span>}
          </p>
          <Linea
            puntos={peso.map((p) => ({ etiqueta: diaYMes(p.fecha), valor: p.kg }))}
            aria={tf.peso.grafico(decimal(peso[0]?.kg ?? 0), decimal(r.ultimo))}
            formato={decimal}
          />
          <p className="xs muted">{tf.peso.fuente}</p>
        </>
      ) : (
        <p className="sm muted">{tf.peso.sinDatos}</p>
      )}
    </section>
  );
}

const rotulo = (c: ColumnaDeMedida) =>
  "nombre" in c ? tf.medidas.conUnidad(c.nombre, c.unidad) : tf.medidas.columnas[c.clave as keyof typeof tf.medidas.columnas];

export function Medidas({ medidas }: { medidas: NonNullable<Ficha["medidas"]> }) {
  const { columnas, filas } = columnasDeMedidas(medidas);
  return (
    <section className="caja">
      <h2>{tf.medidas.titulo}</h2>
      {columnas.length === 0 ? (
        <p className="sm muted">{tf.medidas.sinDatos}</p>
      ) : (
        <>
          <div className="nutri-tabla">
            <table className="num">
              <thead>
                <tr>
                  <th scope="col">{tf.medidas.fecha}</th>
                  {columnas.map((c) => (
                    <th key={c.clave} scope="col">
                      {rotulo(c)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.fecha}>
                    <td>{diaYMes(f.fecha)}</td>
                    {f.valores.map((v, i) => (
                      <td key={columnas[i]?.clave}>{v === null ? "—" : decimal(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="xs muted">{tf.medidas.unidad}</p>
        </>
      )}
    </section>
  );
}

export function FotosDeProgreso({ fotos, urls }: { fotos: NonNullable<Ficha["fotosProgreso"]>; urls: Record<string, string> }) {
  const [ultima, ...otras] = [...new Set(fotos.map((f) => f.fecha))];
  const deLaFecha = (fecha: string) => (
    <div key={fecha}>
      <p className="sm muted num">{diaYMes(fecha)}</p>
      <div className="nutri-fotos">
        {fotos
          .filter((f) => f.fecha === fecha && urls[f.ruta])
          .map((f) => (
            <figure key={f.ruta}>
              {/* Dirección firmada de vida corta: el optimizador de Next la guardaría más tiempo. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={urls[f.ruta]} alt={tf.fotos.poses[f.pose ?? "sin"]} loading="lazy" />
              <figcaption>{tf.fotos.poses[f.pose ?? "sin"]}</figcaption>
            </figure>
          ))}
      </div>
    </div>
  );
  return (
    <section className="caja">
      <h2>{tf.fotos.titulo}</h2>
      {ultima ? (
        <>
          {deLaFecha(ultima)}
          {otras.length > 0 ? (
            <details>
              <summary className="sm">{tf.fotos.otrasFechas}</summary>
              {otras.map(deLaFecha)}
            </details>
          ) : null}
          <p className="xs muted">{tf.fotos.vencen}</p>
        </>
      ) : (
        <p className="sm muted">{tf.fotos.sinDatos}</p>
      )}
    </section>
  );
}

export function QueComparte(props: { nombre: string; secciones: readonly SeccionNutricionista[]; esMenor: boolean }) {
  return (
    <section className="caja">
      <h2>{tf.comparte.titulo}</h2>
      {queComparte(props.secciones, props.esMenor).map((s) => (
        <div key={s.clave} className="nutri-fila">
          <span>{tf.comparte.secciones[s.clave]}</span>
          <Insignia tipo={s.estado === "si" ? "ok" : "neutra"}>{tf.comparte.estados[s.estado]}</Insignia>
        </div>
      ))}
      <p className="xs muted">{tf.comparte.ayuda(props.nombre)}</p>
    </section>
  );
}

export function TarjetaDeficit(props: {
  nombre: string;
  ocultos: Readonly<Record<string, string>>;
  habilitadoEn: string | null;
  tutorEn: string | null;
}) {
  const t = tf.deficit;
  const on = props.habilitadoEn !== null;
  return (
    <section className="caja">
      <h2>{t.titulo}</h2>
      <p className="sm">{t.explica(props.nombre)}</p>
      <div className="nutri-fila">
        <span>{on ? t.habilitadoPorVos : t.estado}</span>
        {props.habilitadoEn ? <b className="num">{diaYMes(props.habilitadoEn)}</b> : <Insignia tipo="neutra">{t.sinHabilitar}</Insignia>}
      </div>
      {on ? (
        <Dialogo claseBoton="btn btn-peligro btn-chico" boton={t.quitar} titulo={t.tituloQuitar(props.nombre)}>
          <FormDialogo accion={habilitarDeficitAccion} ocultos={{ ...props.ocultos, habilitado: "no" }} enviar={t.quitar} enviando={t.guardando} peligro>
            <p className="sm">{t.queQuita(props.nombre)}</p>
          </FormDialogo>
        </Dialogo>
      ) : (
        <Dialogo claseBoton="btn btn-secundario btn-chico" boton={t.habilitar} titulo={t.tituloHabilitar(props.nombre)}>
          <FormDialogo accion={habilitarDeficitAccion} ocultos={{ ...props.ocultos, habilitado: "si" }} enviar={t.enviar} enviando={t.guardando}>
            <p className="sm">{t.queHabilita(props.nombre)}</p>
            <label className="nutri-declaracion">
              <input type="checkbox" name="declaracion" />
              <span>{t.declaracion(props.nombre)}</span>
            </label>
            <p className="sm muted">{t.registro(props.nombre)}</p>
          </FormDialogo>
        </Dialogo>
      )}
      {props.tutorEn ? <p className="xs muted">{t.tutor(diaYMes(props.tutorEn))}</p> : null}
    </section>
  );
}
