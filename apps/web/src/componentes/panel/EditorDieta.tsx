"use client";

import {
  copiarDia,
  DIAS_DE_DIETA,
  MAX_INDICACIONES_DIETA,
  MAX_ITEMS_POR_COMIDA,
  MAX_NOMBRE_DIETA,
  MAX_NOTA_ITEM_DIETA,
  MOMENTOS_COMIDA,
  totalesDeDiaDeDieta,
  vistaPreviaItem,
  type DietaParaEditar,
  type ItemDeDieta,
  type MetaDelSocio,
  type MomentoComida,
} from "@app/shared";
import { useEffect, useState, useTransition } from "react";
import { buscarAlimentosAccion, guardarDietaAccion } from "@/app/(panel)/panel/[cadena]/nutricion/acciones";
import { textos } from "@/i18n/es-AR";
import type { AlimentoDeDieta } from "@/lib/panel/nutricion";
import { diaYMes, entero } from "@/lib/panel/nutricion-formato";
import { Dialogo, useCerrarDialogo } from "./Dialogo";
import { Icono } from "./Icono";

/**
 * Armador de dietas (C-55, mockups 4 a 7). La dieta se guarda entera: la base resuelve y congela los
 * valores de cada alimento; lo que se ve acá es la vista previa con la misma cuenta.
 */

const t = textos.panel.nutricion.armador;

/** `clave` es solo de la pantalla; `porciones` existe en los ítems agregados en esta sesión. */
interface Fila extends ItemDeDieta {
  clave: number;
  por100?: AlimentoDeDieta;
}

let siguiente = 0;
const conClave = (i: ItemDeDieta): Fila => ({ ...i, clave: ++siguiente });

/** Valores de una fila con otra cantidad: con el catálogo a mano o, si no, en proporción a lo guardado. */
function conCantidad(f: Fila, texto: string): Fila {
  const v = Number(texto.replace(",", "."));
  const cantidad = Number.isFinite(v) && v > 0 ? v : null;
  if (!f.alimentoId) return { ...f, cantidadTexto: texto };
  const porPorcion = f.porcionId !== null && f.porcionGramos !== null;
  const gramos = cantidad === null ? null : porPorcion ? Math.round(cantidad * f.porcionGramos! * 10) / 10 : cantidad;
  const base = { ...f, cantidadPorciones: porPorcion ? cantidad : null, gramos, cantidadTexto: null };
  if (gramos === null) return { ...base, kcal: null, proteinasG: null, carbohidratosG: null, grasasG: null };
  if (f.por100) {
    const a = f.por100;
    const v100 = vistaPreviaItem(
      { kcal100g: a.kcal_100g, proteinas100g: a.proteinas_100g, carbohidratos100g: a.carbohidratos_100g, grasas100g: a.grasas_100g },
      { gramos },
    );
    return { ...base, kcal: v100.kcal, proteinasG: v100.proteinasG, carbohidratosG: v100.carbohidratosG, grasasG: v100.grasasG };
  }
  if (!f.gramos || f.kcal === null) return base;
  const r = (x: number | null) => (x === null ? null : Math.round((x * gramos * 10) / f.gramos!) / 10);
  return { ...base, kcal: r(f.kcal), proteinasG: r(f.proteinasG), carbohidratosG: r(f.carbohidratosG), grasasG: r(f.grasasG) };
}

const valorDeCantidad = (f: Fila) => (f.alimentoId ? String((f.porcionId ? f.cantidadPorciones : f.gramos) ?? "") : (f.cantidadTexto ?? ""));

function itemDe(a: AlimentoDeDieta, porcionId: string, dia: number, momento: MomentoComida): Fila {
  const porcion = a.porciones.find((p) => p.id === porcionId) ?? null;
  const fila: Fila = {
    ...conClave({
      dia,
      momento,
      alimentoId: a.id,
      porcionId: porcion?.id ?? null,
      porcionNombre: porcion?.nombre ?? null,
      porcionGramos: porcion?.gramos ?? null,
      cantidadPorciones: null,
      gramos: null,
      cantidadTexto: null,
      nombre: a.nombre,
      kcal: null,
      proteinasG: null,
      carbohidratosG: null,
      grasasG: null,
      nota: null,
    }),
    por100: a,
  };
  return conCantidad(fila, porcion ? "1" : "100");
}

function Buscador({ slug, lleno, onAgregar }: { slug: string; lleno: boolean; onAgregar: (i: AlimentoDeDieta | { nombre: string; cantidad: string }, porcionId: string) => void }) {
  const cerrar = useCerrarDialogo();
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<AlimentoDeDieta[] | null>(null);
  const [porciones, setPorciones] = useState<Record<string, string>>({});
  const [libre, setLibre] = useState({ nombre: "", cantidad: "" });
  const consulta = q.trim().length >= 2;

  useEffect(() => {
    if (!consulta) return;
    let vigente = true;
    const id = window.setTimeout(() => {
      setResultados(null);
      void buscarAlimentosAccion(slug, q).then((r) => {
        if (vigente) setResultados(r);
      });
    }, 250);
    return () => {
      vigente = false;
      window.clearTimeout(id);
    };
  }, [q, consulta, slug]);

  return (
    <div className="form-col">
      <div className="campo-p">
        <label htmlFor="nutri-buscar">{t.buscar}</label>
        <input id="nutri-buscar" className="control" type="search" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      {!consulta ? (
        <p className="sm muted">{t.escribi}</p>
      ) : resultados === null ? (
        <p className="sm muted" role="status">
          {t.buscando}
        </p>
      ) : resultados.length === 0 ? (
        <p className="sm muted">{t.sinResultados}</p>
      ) : (
        <div className="lista-opciones">
          {resultados.map((a) => (
            <div key={a.id} className="opcion">
              <span className="txt">
                <b>{a.nombre}</b>
                <span className="xs muted">{[a.marca, t.por100(Math.round(a.kcal_100g))].filter(Boolean).join(" · ")}</span>
              </span>
              {a.porciones.length > 0 ? (
                <select
                  className="control nutri-porcion"
                  aria-label={t.cantidadDe(a.nombre)}
                  value={porciones[a.id] ?? ""}
                  onChange={(e) => setPorciones({ ...porciones, [a.id]: e.target.value })}
                >
                  <option value="">{t.gramos}</option>
                  {a.porciones.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              ) : null}
              <button
                type="button"
                className="btn btn-secundario btn-chico"
                disabled={lleno}
                aria-label={t.agregarAlimento(a.nombre)}
                onClick={() => {
                  onAgregar(a, porciones[a.id] ?? "");
                  cerrar();
                }}
              >
                {t.agregarBoton}
              </button>
            </div>
          ))}
        </div>
      )}
      <p className="sm muted">{t.libreTitulo}</p>
      <div className="dos-campos">
        <div className="campo-p">
          <label htmlFor="nutri-libre">{t.libreNombre}</label>
          <input id="nutri-libre" className="control" maxLength={120} value={libre.nombre} onChange={(e) => setLibre({ ...libre, nombre: e.target.value })} />
        </div>
        <div className="campo-p">
          <label htmlFor="nutri-libre-cantidad">{t.libreCantidad}</label>
          <input id="nutri-libre-cantidad" className="control" maxLength={40} value={libre.cantidad} onChange={(e) => setLibre({ ...libre, cantidad: e.target.value })} />
        </div>
      </div>
      {lleno ? <p className="xs muted">{t.maximo}</p> : null}
      <div className="dialogo-pie">
        <button type="button" className="btn btn-secundario" onClick={cerrar}>
          {t.cancelar}
        </button>
        <button
          type="button"
          className="btn btn-primario"
          disabled={lleno || !libre.nombre.trim()}
          onClick={() => {
            onAgregar(libre, "");
            cerrar();
          }}
        >
          {t.agregarBoton}
        </button>
      </div>
    </div>
  );
}

function CopiarDias({ dia, conComidas, onCopiar }: { dia: number; conComidas: ReadonlySet<number>; onCopiar: (dias: number[]) => void }) {
  const cerrar = useCerrarDialogo();
  const [elegidos, setElegidos] = useState<number[]>([]);
  return (
    <div className="form-col">
      <div className="lista-opciones">
        {DIAS_DE_DIETA.filter((d) => d !== dia).map((d) => (
          <label key={d} className="opcion">
            <input
              type="checkbox"
              checked={elegidos.includes(d)}
              onChange={() => setElegidos((e) => (e.includes(d) ? e.filter((x) => x !== d) : [...e, d]))}
            />
            <span className="txt">
              <b>{t.dias[d - 1]}</b>
              <span className="xs muted">{conComidas.has(d) ? t.yaTiene : t.vacio}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="nota nota-aviso">{t.reemplaza}</p>
      <div className="dialogo-pie">
        <button type="button" className="btn btn-secundario" onClick={cerrar}>
          {t.cancelar}
        </button>
        <button
          type="button"
          className="btn btn-primario"
          disabled={elegidos.length === 0}
          onClick={() => {
            onCopiar(elegidos);
            cerrar();
          }}
        >
          {t.copiarBoton(elegidos.length)}
        </button>
      </div>
    </div>
  );
}

function ConfirmarPublicar(props: { texto: string; vacios: string | null; onPublicar: () => void }) {
  const cerrar = useCerrarDialogo();
  return (
    <div className="form-col">
      <p className="sm">{props.texto}</p>
      {props.vacios ? <p className="nota nota-aviso">{props.vacios}</p> : null}
      <div className="dialogo-pie">
        <button type="button" className="btn btn-secundario" onClick={cerrar}>
          {t.seguirEditando}
        </button>
        <button
          type="button"
          className="btn btn-primario"
          onClick={() => {
            props.onPublicar();
            cerrar();
          }}
        >
          {t.publicar}
        </button>
      </div>
    </div>
  );
}

export function EditorDieta(props: { slug: string; socio: string; nombreSocio: string; dieta: DietaParaEditar; meta: MetaDelSocio | null }) {
  const [filas, setFilas] = useState<Fila[]>(() => props.dieta.items.map(conClave));
  const [nombre, setNombre] = useState(props.dieta.nombre ?? "");
  const [indicaciones, setIndicaciones] = useState(props.dieta.indicaciones ?? "");
  const [dia, setDia] = useState<number>(1);
  const [version, setVersion] = useState(props.dieta.version);
  const [publicada, setPublicada] = useState(props.dieta.publicada);
  const [borrador, setBorrador] = useState(props.dieta.esBorrador);
  const [sucio, setSucio] = useState(false);
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, ejecutar] = useTransition();

  // Salir con cambios sin guardar pide confirmación del navegador.
  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  const cambiar = (nuevas: Fila[]) => {
    setFilas(nuevas);
    setSucio(true);
    setMensaje(null);
  };
  const editar = (clave: number, f: (x: Fila) => Fila) => cambiar(filas.map((x) => (x.clave === clave ? f(x) : x)));

  const conComidas = new Set(filas.map((f) => f.dia));
  const vacios = DIAS_DE_DIETA.filter((d) => !conComidas.has(d)).map((d) => t.dias[d - 1]!.toLowerCase());
  const totales = totalesDeDiaDeDieta(filas, dia);
  const nombreDia = t.dias[dia - 1]!;

  const enviar = (publicar: boolean) => {
    if (!nombre.trim()) {
      setMensaje({ ok: false, texto: t.faltaNombre });
      return;
    }
    ejecutar(async () => {
      const r = await guardarDietaAccion({
        cadena: props.slug,
        socio: props.socio,
        dieta: { nombre, indicaciones, items: filas.map(({ clave: _clave, por100: _por100, ...i }) => i) },
        version,
        publicar,
      });
      setVersion(r.version);
      setMensaje({ ok: r.ok === true, texto: r.mensaje ?? "" });
      if (r.version !== version) {
        setSucio(false);
        setBorrador(true);
      }
      if (publicar && r.ok) {
        setBorrador(false);
        setPublicada({ nombre: nombre.trim(), publicadaEn: new Date().toISOString() });
      }
    });
  };

  const subtitulo = borrador
    ? [t.borrador, publicada ? t.sigueViendo(props.nombreSocio, diaYMes(publicada.publicadaEn)) : null].filter(Boolean).join(" · ")
    : publicada
      ? t.publicadaEl(diaYMes(publicada.publicadaEn))
      : t.nueva;

  return (
    <>
      <div className="cab">
        <div>
          <h1>{t.titulo(props.nombreSocio)}</h1>
          <p className="muted">{subtitulo}</p>
        </div>
        <Dialogo claseBoton="btn btn-secundario" boton={t.copiar(nombreDia)} titulo={t.copiarTitulo(nombreDia)}>
          <CopiarDias dia={dia} conComidas={conComidas} onCopiar={(hacia) => cambiar(copiarDia(filas, dia, hacia).map((f) => conClave(f)))} />
        </Dialogo>
      </div>

      <div className="nutri-editor">
        <div>
          <section className="caja form-col">
            <div className="campo-p">
              <label htmlFor="dieta-nombre">{t.nombre}</label>
              <input id="dieta-nombre" className="control" maxLength={MAX_NOMBRE_DIETA} value={nombre} onChange={(e) => { setNombre(e.target.value); setSucio(true); }} />
            </div>
            <div className="campo-p">
              <label htmlFor="dieta-indicaciones">{t.indicaciones}</label>
              <textarea id="dieta-indicaciones" className="control" rows={3} maxLength={MAX_INDICACIONES_DIETA} value={indicaciones} onChange={(e) => { setIndicaciones(e.target.value); setSucio(true); }} />
            </div>
          </section>

          <div className="nutri-dias" role="tablist" aria-label={t.dia}>
            {DIAS_DE_DIETA.map((d) => (
              <button key={d} type="button" role="tab" aria-selected={d === dia} aria-label={t.dias[d - 1]} className="nutri-pestana" onClick={() => setDia(d)}>
                <b>{t.diasCortos[d - 1]}</b>
                <small className="num">{conComidas.has(d) ? entero(totalesDeDiaDeDieta(filas, d).total.kcal) : "—"}</small>
              </button>
            ))}
          </div>

          {MOMENTOS_COMIDA.map((m) => {
            const propias = filas.filter((f) => f.dia === dia && f.momento === m);
            return (
              <section key={m} className="nutri-comida">
                <header>
                  <h2>{t.momentos[m]}</h2>
                  <span className="sm muted num">{entero(totales.porMomento[m].kcal)} kcal</span>
                </header>
                {propias.map((f) => (
                  <div key={f.clave} className="nutri-item">
                    <div>
                      <b>{f.nombre}</b>
                      <input
                        className="nutri-nota"
                        aria-label={t.notaDe(f.nombre)}
                        placeholder={f.kcal === null && !f.alimentoId ? t.itemLibre : t.notaHueco}
                        maxLength={MAX_NOTA_ITEM_DIETA}
                        value={f.nota ?? ""}
                        onChange={(e) => editar(f.clave, (x) => ({ ...x, nota: e.target.value || null }))}
                      />
                    </div>
                    <div className="unidad-campo">
                      <input
                        className="control num"
                        aria-label={t.cantidadDe(f.nombre)}
                        inputMode={f.alimentoId ? "decimal" : "text"}
                        maxLength={40}
                        value={valorDeCantidad(f)}
                        onChange={(e) => editar(f.clave, (x) => conCantidad(x, e.target.value))}
                      />
                      {f.alimentoId ? <span aria-hidden="true">{f.porcionNombre ?? t.gramos}</span> : null}
                    </div>
                    <span className="sm num nutri-kcal">{f.kcal === null ? "—" : `${entero(f.kcal)} kcal`}</span>
                    <button type="button" className="btn btn-secundario nutri-quitar" aria-label={t.quitarItem(f.nombre)} onClick={() => cambiar(filas.filter((x) => x.clave !== f.clave))}>
                      <Icono nombre="cerrar" />
                    </button>
                  </div>
                ))}
                <div className="nutri-agregar">
                  <Dialogo
                    claseBoton="btn btn-fantasma btn-chico"
                    boton={
                      <>
                        <Icono nombre="mas" />
                        {t.agregar(t.agregarEn[m])}
                      </>
                    }
                    titulo={t.buscarTitulo(t.agregarEn[m])}
                  >
                    <Buscador
                      slug={props.slug}
                      lleno={propias.length >= MAX_ITEMS_POR_COMIDA}
                      onAgregar={(x, porcionId) =>
                        cambiar([
                          ...filas,
                          "id" in x
                            ? itemDe(x, porcionId, dia, m)
                            : conClave({
                                dia, momento: m, alimentoId: null, porcionId: null, porcionNombre: null, porcionGramos: null,
                                cantidadPorciones: null, gramos: null, cantidadTexto: x.cantidad || null, nombre: x.nombre.trim(),
                                kcal: null, proteinasG: null, carbohidratosG: null, grasasG: null, nota: null,
                              }),
                        ])
                      }
                    />
                  </Dialogo>
                </div>
              </section>
            );
          })}
        </div>

        <aside className="caja">
          <h2>{nombreDia}</h2>
          <p className="nutri-total num">
            {entero(totales.total.kcal)} {props.meta ? <span className="sm muted">{t.deMeta(entero(props.meta.kcal))}</span> : <span className="sm muted">kcal</span>}
          </p>
          {props.meta ? (
            <div className="nutri-barra">
              <i style={{ width: `${Math.min(100, (totales.total.kcal / props.meta.kcal) * 100)}%`, background: "var(--brand-accent)" }} />
            </div>
          ) : null}
          {(
            [
              ["proteinas", "protein", totales.total.proteinasG, props.meta?.proteinasG],
              ["carbohidratos", "carbs", totales.total.carbohidratosG, props.meta?.carbohidratosG],
              ["grasas", "fat", totales.total.grasasG, props.meta?.grasasG],
            ] as const
          ).map(([clave, color, valor, objetivo]) => (
            <div key={clave} className="nutri-macro sm">
              <div>
                <span>{t[clave]}</span>
                <span className="num">
                  <b>{entero(valor)}</b> {objetivo ? t.deGramos(objetivo) : t.gramos}
                </span>
              </div>
              <div className="nutri-barra">
                <i style={{ width: `${objetivo ? Math.min(100, (valor / objetivo) * 100) : 0}%`, background: `var(--macro-${color})` }} />
              </div>
            </div>
          ))}
          <p className="xs muted">
            {totales.itemsSinValores > 0 ? `${t.sinValores(totales.itemsSinValores)} ` : ""}
            {props.meta ? t.metaVigente(props.nombreSocio) : t.sinMeta}
          </p>
        </aside>
      </div>

      <div className="nutri-pie">
        <span className={mensaje && !mensaje.ok ? "sm nota-error-texto" : "sm muted"} role="status">
          {mensaje?.texto || (sucio ? t.sinGuardar : vacios.length > 0 ? t.diasVacios(vacios.join(", ")) : "")}
        </span>
        <div className="grupo-botones">
          <button type="button" className="btn btn-secundario" disabled={ocupado} onClick={() => enviar(false)}>
            {ocupado ? t.guardando : t.guardar}
          </button>
          <Dialogo claseBoton="btn btn-primario" boton={t.publicar} titulo={t.publicarTitulo(nombre.trim())}>
            <ConfirmarPublicar
              texto={t.publicarTexto(props.nombreSocio, publicada?.nombre ?? null)}
              vacios={vacios.length > 0 ? t.publicarVacios(props.nombreSocio, vacios.join(", ")) : null}
              onPublicar={() => enviar(true)}
            />
          </Dialogo>
        </div>
      </div>
    </>
  );
}
