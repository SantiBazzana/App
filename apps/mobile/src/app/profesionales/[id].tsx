import {
  DIAS_DE_ACCESO,
  resumenDeAcceso,
  SECCIONES_PROFESIONAL,
  type MisProfesionales,
  type SeccionProfesional,
} from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, EtiquetaSeccion, Lista, SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Casilla } from "@/componentes/compartir/Piezas";
import { HojaConfirmar } from "@/componentes/profesionales/Piezas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useProfesionales } from "@/estado/profesionales";
import { t } from "@/i18n/t";
import { diaMes } from "@/lib/fecha";
import {
  actualizarAcceso,
  renovarAcceso,
  revocarAcceso,
  type Resultado,
} from "@/lib/profesionales";

type Acceso = MisProfesionales["accesos"][number];

/** C-33 (mockups 3 y 4): detalle de un acceso; renovar, cambiar lo que ve o cortarlo. Cortar vale siempre. */
export default function DetalleDeProfesional() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { cadena } = useCadenaDeLaApp();
  const { resultado, recargar } = useProfesionales(cadena?.id ?? null);
  const acceso = resultado?.ok ? resultado.valor.accesos.find((a) => a.id === id) : undefined;
  if (resultado && !acceso) {
    return (
      <PantallaAcceso volver={t("profesionales.titulo")}>
        <Aviso tono="advertencia" texto={t("profesionales.errores.generico")} />
      </PantallaAcceso>
    );
  }
  if (!acceso) return <PantallaAcceso volver={t("profesionales.titulo")}>{null}</PantallaAcceso>;
  // Con `key`, cada acceso arranca con sus valores y no hace falta copiarlos a mano.
  return <Detalle key={acceso.id} acceso={acceso} recargar={recargar} />;
}

function Detalle({ acceso, recargar }: { acceso: Acceso; recargar: () => Promise<void> }) {
  const { servicio } = useCadenaDeLaApp();
  const [elegidas, setElegidas] = useState<SeccionProfesional[]>(acceso.secciones);
  const [editar, setEditar] = useState(acceso.puedeEditarMetas);
  const [dias, setDias] = useState<(typeof DIAS_DE_ACCESO)[number]>(DIAS_DE_ACCESO[1]);
  const [cortando, setCortando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const vigente = acceso.estado === "vigente";
  const suspendida = servicio === "suspendido";
  const secciones = SECCIONES_PROFESIONAL.filter(
    (s) => elegidas.includes(s) && (s !== "fotos" || elegidas.includes("comidas")),
  );

  const correr = async (accion: () => Promise<Resultado>) => {
    setError(null);
    setOcupado(true);
    const r = await accion();
    setOcupado(false);
    if (r.ok) await recargar();
    else setError(r.mensaje);
    return r.ok;
  };

  const cortar = async () => {
    const ok = await correr(() => revocarAcceso(acceso.id));
    setCortando(false);
    if (ok) router.back();
  };

  const resumen = resumenDeAcceso({
    secciones: acceso.secciones,
    puedeEditarMetas: acceso.puedeEditarMetas,
    historialDesde: acceso.historialDesde,
  });
  const estado = t(`profesionales.${acceso.estado === "revocado" ? "cortado" : acceso.estado}`);

  return (
    <PantallaAcceso volver={t("profesionales.titulo")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">
        {acceso.email ?? t("profesionales.detalleTitulo")}
      </Texto>
      {error ? <Aviso tono="error" texto={error} /> : null}
      <Tarjeta>
        <Texto tamanio="sm">
          <Texto peso="bold">{t("profesionales.verA")}</Texto> {resumen.ve}
        </Texto>
        <Texto tamanio="sm">
          <Texto peso="bold">{t("profesionales.puedeA")}</Texto> {resumen.puede}
        </Texto>
        <Texto tamanio="sm">{`${estado} · ${t("profesionales.hasta", { fecha: diaMes(acceso.venceEn.slice(0, 10)) })}`}</Texto>
        {acceso.deficitHabilitado ? <Texto tamanio="sm">{t("profesionales.deficit")}</Texto> : null}
      </Tarjeta>
      {vigente ? (
        <>
          <EtiquetaSeccion>{t("profesionales.queCompartir")}</EtiquetaSeccion>
          <Lista>
            {SECCIONES_PROFESIONAL.map((s, i) => (
              <Casilla
                key={s}
                primera={i === 0}
                etiqueta={t(`profesionales.seccion.${s}`)}
                marcada={secciones.includes(s)}
                deshabilitada={suspendida || (s === "fotos" && !elegidas.includes("comidas"))}
                onCambio={(v) =>
                  setElegidas((previas) => (v ? [...previas, s] : previas.filter((p) => p !== s)))
                }
              />
            ))}
          </Lista>
          <Lista>
            <Casilla
              primera
              etiqueta={t("profesionales.puedeEditar")}
              marcada={editar}
              deshabilitada={suspendida}
              onCambio={setEditar}
            />
          </Lista>
          <Boton
            etiqueta={t("profesionales.guardarCambios")}
            etiquetaCargando={t("profesionales.guardando")}
            variante="secundario"
            cargando={ocupado}
            disabled={suspendida || secciones.length === 0}
            onPress={() => void correr(() => actualizarAcceso(acceso.id, secciones, editar))}
          />
          <EtiquetaSeccion>{t("profesionales.renovar")}</EtiquetaSeccion>
          <SelectorSegmentado
            etiqueta={t("profesionales.renovar")}
            opciones={DIAS_DE_ACCESO.map((d) => ({
              valor: d,
              etiqueta: t("profesionales.dias", { n: d }),
            }))}
            seleccionado={dias}
            onCambio={setDias}
          />
          <Texto tamanio="xs" tono="muted">
            {t("profesionales.renovarAyuda")}
          </Texto>
          <Boton
            etiqueta={t("profesionales.renovar")}
            variante="secundario"
            disabled={suspendida}
            onPress={() => void correr(() => renovarAcceso(acceso.id, dias))}
          />
        </>
      ) : null}
      <View style={{ flex: 1 }} />
      {vigente ? (
        <Boton
          etiqueta={t("profesionales.cortar")}
          variante="peligro"
          grande
          onPress={() => setCortando(true)}
        />
      ) : null}
      <HojaConfirmar
        visible={cortando}
        titulo={t("profesionales.cortarTitulo", { email: acceso.email ?? "" })}
        texto={t("profesionales.cortarTexto")}
        confirmar={t("profesionales.cortarConfirmar")}
        cargando={ocupado}
        onConfirmar={() => void cortar()}
        onCancelar={() => setCortando(false)}
      />
    </PantallaAcceso>
  );
}
