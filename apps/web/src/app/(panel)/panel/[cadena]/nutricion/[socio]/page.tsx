import { diasDelDiario, etiquetas, metasVigentes } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { guardarMetasAccion, quitarDietaAccion } from "@/app/(panel)/panel/[cadena]/nutricion/acciones";
import { EstadoVacio, Insignia, Nota } from "@/componentes/panel/Base";
import { Dialogo, FormDialogo } from "@/componentes/panel/Dialogo";
import { CamposDeMetas } from "@/componentes/panel/FormMetas";
import { FotosDeProgreso, Medidas, NoComparte, Peso, QueComparte, TarjetaDeficit } from "@/componentes/panel/SeguimientoNutricion";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { DIAS_DEL_DIARIO, fichaDeNutricion } from "@/lib/panel/nutricion";
import { diaYMes, entero } from "@/lib/panel/nutricion-formato";
import { firmarFotosDeFicha, objetivosPermitidos } from "@/lib/panel/nutricion-seguimiento";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteDeProfesional } from "@/lib/supabase/servicio";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.nutricion;
const tf = t.ficha;
const tc = textos.panel.comun;

const macros = (v: { proteinasG: number; carbohidratosG: number; grasasG: number }) =>
  `P ${entero(v.proteinasG)} · C ${entero(v.carbohidratosG)} · G ${entero(v.grasasG)}`;

/** La ficha de un socio que eligió a quien mira (C-55, mockup 3). Cada apertura queda contada. */
async function Ficha({ params, searchParams }: PageProps<"/panel/[cadena]/nutricion/[socio]">) {
  const { cadena: slug, socio } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "nutricion");
  const { dias: pedidos } = await searchParams;
  const dias = DIAS_DEL_DIARIO.find((d) => String(d) === pedidos) ?? 7;
  const ficha = await fichaDeNutricion(await clienteServidor(), ctx.cadena.id, socio, dias);
  const base = `/panel/${slug}/nutricion`;

  if (ficha.resultado === "NO_DISPONIBLE") {
    return (
      <section className="caja">
        <EstadoVacio
          icono="candado"
          titulo={t.noDisponibleTitulo}
          texto={t.noDisponibleTexto}
          accion={
            <Link className="btn btn-secundario" href={base}>
              {t.volver}
            </Link>
          }
        />
      </section>
    );
  }

  const diario = diasDelDiario(ficha.comidas, ficha.agua, ficha.desde, ficha.hoy);
  const vigentes = metasVigentes(ficha.metas);
  const nombre = ficha.nombre ?? "";
  const ocultos = { cadena: slug, socio };
  const objetivo = vigentes[0]?.objetivo;
  const armar = ficha.borrador ? tf.seguir : ficha.publicada ? tf.editar : tf.armar;
  const comparte = (s: (typeof ficha.secciones)[number]) => ficha.secciones.includes(s);
  const fotos = await firmarFotosDeFicha(clienteDeProfesional(), ficha);

  return (
    <>
      <p className="migas sm muted">
        <Link href={base}>{t.titulo}</Link> / {nombre}
      </p>
      <div className="cab">
        <div>
          <h1>{nombre}</h1>
          <p className="muted">
            {[ficha.sedes.join(", "), objetivo ? tf.objetivo(etiquetas.objetivo[objetivo]) : null, tf.teEligio(diaYMes(ficha.vinculoDesde))]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {ficha.esMenor ? <Insignia tipo="aviso">{tf.menor}</Insignia> : null}
        </div>
        <Link className="btn btn-primario" href={`${base}/${socio}/dieta`}>
          {armar}
        </Link>
      </div>

      <div className="nutri-ficha">
        <div>
        <section className="caja">
          <div className="caja-cab">
            <h2>{tf.registro}</h2>
            <form className="grupo-botones">
              <select className="control" name="dias" defaultValue={dias} aria-label={tf.periodo}>
                {DIAS_DEL_DIARIO.map((d) => (
                  <option key={d} value={d}>
                    {tf.ultimos(d)}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn btn-secundario btn-chico">
                {tf.ver}
              </button>
            </form>
          </div>
          {diario.promedio ? (
            <p className="sm muted">
              {tf.promedio(diario.diasConRegistro)} <b className="num">{entero(diario.promedio.kcal)} kcal</b> · {macros(diario.promedio)}
            </p>
          ) : (
            <p className="sm muted">{tf.sinRegistros}</p>
          )}
          {diario.dias.map((d) => (
            <details key={d.fecha} className="nutri-dia">
              <summary>
                <b className="num">{diaYMes(d.fecha)}</b>
                <span className="muted num">{d.conRegistro ? macros(d.total) : tf.sinDia}</span>
                <span className="num">{d.conRegistro ? `${entero(d.total.kcal)} kcal` : ""}</span>
              </summary>
              <div className="nutri-det sm">
                {d.comidas.map((c, i) => (
                  <div key={`${c.momento}-${i}`} className="nutri-momento">
                    <b>{c.momentoNombre ?? t.armador.momentos[c.momento]}</b>
                    <div className="nutri-momento-items">
                    {c.fotoRuta && fotos.comida[c.fotoRuta] ? (
                      // Dirección firmada de vida corta: el optimizador de Next la guardaría más tiempo.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="nutri-plato" src={fotos.comida[c.fotoRuta]} alt={tf.fotoDelPlato} loading="lazy" />
                    ) : null}
                    <ul>
                      {c.items.map((x, j) => (
                        <li key={j}>
                          {x.nombre}
                          {x.gramos ? ` · ${entero(x.gramos)} g` : ""} · <span className="num">{entero(x.kcal)} kcal</span>
                          {x.origen === "dieta" ? (
                            <span className={x.conCambios ? "nutri-marca cambios" : "nutri-marca"}>
                              {x.conCambios ? tf.marcas.conCambios : tf.marcas.dieta}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    </div>
                  </div>
                ))}
                {d.aguaMl ? <span className="muted">{tf.agua(d.aguaMl)}</span> : null}
              </div>
            </details>
          ))}
          {comparte("fotos") ? null : <NoComparte texto={tf.noComparte.fotos} />}
        </section>

          {ficha.peso ? <Peso peso={ficha.peso} dias={dias} /> : null}
          {ficha.medidas ? <Medidas medidas={ficha.medidas} /> : null}
          {ficha.fotosProgreso ? <FotosDeProgreso fotos={ficha.fotosProgreso} urls={fotos.progreso} /> : null}
          {comparte("peso") && comparte("medidas") && comparte("fotos_progreso") ? null : (
            <section className="caja">
              <h2>{tf.noComparte.titulo}</h2>
              {comparte("peso") ? null : <NoComparte texto={tf.noComparte.peso} />}
              {comparte("medidas") ? null : <NoComparte texto={tf.noComparte.medidas} />}
              {comparte("fotos_progreso") ? null : <NoComparte texto={ficha.esMenor ? tf.noComparte.menor : tf.noComparte.fotos_progreso} />}
              <p className="xs muted">{tf.noComparte.ayuda(nombre)}</p>
            </section>
          )}
        </div>

        <div>
          {ficha.esMenor ? (
            <TarjetaDeficit nombre={nombre} ocultos={ocultos} habilitadoEn={ficha.deficitHabilitadoEn} tutorEn={ficha.tutorAutorizadoEn} />
          ) : null}
          <QueComparte nombre={nombre} secciones={ficha.secciones} esMenor={ficha.esMenor} />
          <section className="caja">
            <h2>{tf.dieta}</h2>
            <p className="sm">{ficha.publicada ? tf.publicada(ficha.publicada.nombre, diaYMes(ficha.publicada.publicadaEn)) : tf.sinDieta}</p>
            {ficha.borrador ? <p className="sm muted">{tf.borrador(ficha.borrador.nombre)}</p> : null}
            {ficha.publicada ? (
              <Dialogo claseBoton="btn btn-fantasma btn-chico" boton={tf.quitar} titulo={tf.quitarTitulo(ficha.publicada.nombre)}>
                <FormDialogo accion={quitarDietaAccion} ocultos={ocultos} enviar={tf.quitarBoton} enviando={tf.quitando} peligro>
                  <p className="sm">{tf.quitarTexto(nombre)}</p>
                </FormDialogo>
              </Dialogo>
            ) : null}
          </section>
          <section className="caja">
            <h2>{tf.metas}</h2>
            {vigentes.length === 0 ? <p className="sm muted">{tf.sinMetas}</p> : null}
            {vigentes.map((m) => (
              <p key={m.tipoDia} className="sm">
                <b>{tf.tiposDeDia[m.tipoDia]}</b>
                <br />
                <span className="num">
                  {entero(m.kcal)} kcal · {macros(m)}
                </span>
              </p>
            ))}
            <Dialogo claseBoton="btn btn-secundario btn-chico" boton={tf.cambiarMetas} titulo={tf.metasTitulo(nombre)}>
              <FormDialogo accion={guardarMetasAccion} ocultos={ocultos} enviar={tf.guardarMetas} enviando={tc.guardando}>
                <CamposDeMetas vigentes={vigentes} objetivos={objetivosPermitidos(ficha)} />
                <p className="sm muted">{tf.metasAyuda(nombre)}</p>
              </FormDialogo>
            </Dialogo>
          </section>
          <Nota titulo={t.titulo}>{tf.privacidad}</Nota>
        </div>
      </div>
    </>
  );
}

export default function PaginaFicha(props: PageProps<"/panel/[cadena]/nutricion/[socio]">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Ficha {...props} />
    </Suspense>
  );
}
