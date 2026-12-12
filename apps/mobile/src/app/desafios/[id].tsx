import { fechaLocal, type DesafioDeLaApp } from "@app/shared";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Aviso, EtiquetaSeccion, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Barra, HojaParticipar, HojaSalir, TablaRanking } from "@/componentes/Desafios";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useAccionesDeDesafio, useDesafios, useRanking } from "@/estado/desafios";
import { useSinSincronizar } from "@/estado/desafios-pendientes";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { cifra, comoFunciona, cuando, deLaMeta, objetivoDe, participan } from "@/lib/desafios";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

/** Detalle de un desafío (C-41, mockups 3 a 8 y 13). */
export default function PantallaDesafio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useApariencia();
  const { datos, origen, reintentar } = useDesafios();
  const d = datos?.desafios.find((x) => x.id === id) ?? null;

  return (
    <PantallaEjercicios testID="pantalla-desafio">
      <BarraNavegacion titulo={t("desafios.detalleTitulo")} respaldo="/desafios" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }} keyboardShouldPersistTaps="handled">
        {origen === "sin_conexion" ? (
          <Aviso tono="advertencia" titulo={t("desafios.sinConexionTitulo")} texto={t("desafios.sinConexionTexto")} testID="aviso-sin-conexion" />
        ) : null}
        {origen === "error" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="error" titulo={t("desafios.errorTitulo")} texto={t("desafios.errorTexto")} />
            <Boton etiqueta={t("desafios.reintentar")} variante="secundario" onPress={reintentar} />
          </View>
        ) : null}
        {origen === "cargando" ? <Texto tono="muted">{t("desafios.cargando")}</Texto> : null}
        {datos && !d ? <Texto tono="muted">{t("desafios.noEncontrado")}</Texto> : null}
        {d && datos ? <Cuerpo d={d} hoy={datos.hoy} ultimoAlias={datos.ultimoAlias} sinConexion={origen === "sin_conexion"} /> : null}
      </ScrollView>
    </PantallaEjercicios>
  );
}

function Cuerpo({ d, hoy, ultimoAlias, sinConexion }: { d: DesafioDeLaApp; hoy: string; ultimoAlias: string | null; sinConexion: boolean }) {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const unidad = preferencias.unidadPeso;
  const acciones = useAccionesDeDesafio();
  const sinSincronizar = useSinSincronizar();
  const [hoja, setHoja] = useState<"participar" | "salir" | null>(null);

  const terminado = d.estado === "terminado";
  const abierto = d.estado === "proximo" || d.estado === "en_curso";
  const ranking = useRanking(d.id, d.participa && d.rankingVisible);
  const cumplido = (d.progreso ?? 0) >= d.objetivo;
  const zona = zonaDelTelefono();
  const pendientes =
    d.participa && !terminado
      ? sinSincronizar.filter((e) => {
          const dia = fechaLocal(new Date(e.inicio), zona);
          return dia >= d.inicio && dia <= d.fin;
        }).length
      : 0;

  return (
    <>
      {d.aliasOculto && !terminado ? (
        <Aviso
          tono="error"
          titulo={t("desafios.ocultadoTitulo")}
          texto={t(sinConexion ? "desafios.ocultadoTextoSinConexion" : "desafios.ocultadoTexto")}
          testID="alias-oculto"
        />
      ) : null}

      <Tarjeta style={{ gap: tokens.space2 }}>
        <Texto tamanio="lg" peso="bold" accessibilityRole="header">{d.titulo}</Texto>
        <Texto tamanio="sm" tono="muted">{`${objetivoDe(d, unidad)} · ${cuando(d, hoy)}`}</Texto>
        {d.participa && d.estado !== "proximo" ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: tokens.space2 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space2 }}>
                <Texto tamanio="2xl" peso="bold" style={{ fontVariant: ["tabular-nums"] }}>{cifra(d, d.progreso ?? 0, unidad)}</Texto>
                <Texto tamanio="sm" tono="muted">{deLaMeta(d, unidad)}</Texto>
              </View>
              {d.posicion ? <Texto tamanio="sm" tono="muted">{t("desafios.puesto", { puesto: d.posicion, total: d.participantes })}</Texto> : null}
            </View>
            <Barra valor={d.progreso ?? 0} maximo={d.objetivo} />
            {cumplido ? (
              <Texto tamanio="sm" peso="semibold" tono="exito">{t(terminado ? "desafios.cumplido" : "desafios.cumplidoSigue")}</Texto>
            ) : null}
          </>
        ) : d.descripcion ? (
          <Texto tamanio="sm">{d.descripcion}</Texto>
        ) : null}
      </Tarjeta>

      {pendientes > 0 ? (
        <Aviso
          titulo={pendientes === 1 ? t("desafios.pendienteUno") : t("desafios.pendienteVarios", { n: pendientes })}
          texto={t(pendientes === 1 ? "desafios.pendienteTexto" : "desafios.pendienteTextoVarios")}
          testID="sin-sincronizar"
        />
      ) : null}

      {!d.participa ? (
        <>
          <Tarjeta style={{ gap: tokens.space2 }}>
            <Texto tamanio="sm" tono="muted" peso="semibold" mayusculas>{t("desafios.comoFunciona")}</Texto>
            <Texto tamanio="sm" tono="muted">{comoFunciona(d)}</Texto>
          </Tarjeta>
          <Texto tamanio="sm" tono="muted">
            {d.rankingVisible ? `${participan(d.participantes)} ${t("desafios.rankingSoloParticipantes")}` : `${participan(d.participantes)} ${t("desafios.sinRanking")}`}
          </Texto>
          {abierto ? (
            <Boton etiqueta={t("desafios.participar")} grande disabled={sinConexion} onPress={() => setHoja("participar")} testID="participar" />
          ) : null}
        </>
      ) : !d.rankingVisible ? (
        <Texto tamanio="sm" tono="muted">{`${participan(d.participantes)} ${t("desafios.sinRanking")}`}</Texto>
      ) : ranking.datos && ranking.datos.length > 0 ? (
        <>
          <EtiquetaSeccion>
            {terminado ? t("desafios.rankingFinal") : ranking.datos.length > 50 ? t("desafios.rankingCon", { n: d.participantes }) : t("desafios.ranking")}
          </EtiquetaSeccion>
          <TablaRanking d={d} filas={ranking.datos} unidad={unidad} />
        </>
      ) : null}

      {d.participa && !terminado ? (
        <>
          {d.rankingVisible ? (
            <Boton etiqueta={t("desafios.cambiarAlias")} variante="secundario" disabled={sinConexion} onPress={() => setHoja("participar")} testID="cambiar-alias" />
          ) : null}
          {abierto ? (
            <Boton etiqueta={t("desafios.salir")} variante="peligro" disabled={sinConexion} onPress={() => setHoja("salir")} testID="salir" />
          ) : null}
        </>
      ) : null}

      <HojaParticipar
        visible={hoja === "participar"}
        onCerrar={() => setHoja(null)}
        conRanking={d.rankingVisible}
        cambiando={d.participa}
        aliasInicial={d.participa ? (d.aliasOculto ? "" : (d.alias ?? "")) : (ultimoAlias ?? "")}
        onConfirmar={(alias) => acciones.participar(d.id, alias)}
      />
      <HojaSalir visible={hoja === "salir"} onCerrar={() => setHoja(null)} onConfirmar={() => acciones.dejar(d.id)} />
    </>
  );
}
