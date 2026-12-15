import type { Logro } from "@app/shared";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Aviso, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Barra, FilaDeLogro } from "@/componentes/Desafios";
import { HojaCompartir } from "@/componentes/social/HojaCompartir";
import { useFeedSocial, useMiPerfilSocial } from "@/estado/social";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useLogros, useMarcarVistos } from "@/estado/desafios";
import { t } from "@/i18n/t";
import { logrosSinVer } from "@/lib/desafios";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

const GANADOS_A_LA_VISTA = 3;

/** Logros del socio (C-41, mockup 9). Abrirla con conexión deja vistos los nuevos. */
export default function PantallaLogros() {
  const { tokens } = useApariencia();
  const { datos, origen, reintentar } = useLogros();
  const [todos, setTodos] = useState(false);
  const [aCompartir, setACompartir] = useState<string | null>(null);
  const social = useMiPerfilSocial();
  const feed = useFeedSocial(!!social.data);
  const compartidos = new Set(feed.data?.pages.flat().flatMap((p) => (p.mia && p.tipo === "logro" ? [p.datos.clave] : [])));
  useMarcarVistos(origen === "servidor" ? logrosSinVer(datos ?? []).map((l) => l.clave) : []);

  const zona = zonaDelTelefono();
  const dia = new Intl.DateTimeFormat("es-AR", { timeZone: zona, day: "numeric", month: "long" });
  const logros = datos ?? [];
  const ganados = logros.filter((l) => l.obtenidoEn).sort((a, b) => b.obtenidoEn!.localeCompare(a.obtenidoEn!));
  const faltan = logros.filter((l) => !l.obtenidoEn).sort((a, b) => b.avance / b.umbral - a.avance / a.umbral);
  const lista = (hijos: Logro[], fila: (l: Logro, i: number) => React.ReactNode) =>
    hijos.length === 0 ? null : (
      <View style={{ backgroundColor: tokens.colorSurface, borderColor: tokens.colorBorder, borderWidth: 1, borderRadius: tokens.radiusLg, overflow: "hidden" }}>
        {hijos.map(fila)}
      </View>
    );

  return (
    <PantallaEjercicios testID="pantalla-logros">
      <BarraNavegacion titulo={t("logros.titulo")} respaldo="/inicio" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        <Texto tamanio="sm" tono="muted">{t("logros.bajada")}</Texto>
        {origen === "sin_conexion" ? (
          <Aviso tono="advertencia" titulo={t("logros.sinConexionTitulo")} texto={t("logros.sinConexionTexto")} testID="aviso-sin-conexion" />
        ) : null}
        {origen === "error" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="error" titulo={t("logros.errorTitulo")} texto={t("logros.errorTexto")} />
            <Boton etiqueta={t("logros.reintentar")} variante="secundario" onPress={reintentar} />
          </View>
        ) : null}
        {origen === "cargando" ? <Texto tono="muted">{t("logros.cargando")}</Texto> : null}

        {datos ? <EtiquetaSeccion>{t("logros.ganados", { n: ganados.length, total: logros.length })}</EtiquetaSeccion> : null}
        {lista(todos ? ganados : ganados.slice(0, GANADOS_A_LA_VISTA), (l, i) => (
          <FilaDeLogro key={l.clave} logro={l} primera={i === 0} detalle={dia.format(new Date(l.obtenidoEn!))}>
            <Boton etiqueta={t(compartidos.has(l.clave) ? "social.compartido" : "social.compartir")} variante="fantasma" onPress={() => setACompartir(l.clave)} testID={`compartir-${l.clave}`} />
          </FilaDeLogro>
        ))}
        {!todos && ganados.length > GANADOS_A_LA_VISTA ? (
          <Pressable accessibilityRole="button" onPress={() => setTodos(true)} testID="ver-todos" style={{ minHeight: tokens.touchMin, justifyContent: "center" }}>
            <Texto tamanio="sm" peso="semibold" tono="acento">{t("logros.verTodos", { n: ganados.length })}</Texto>
          </Pressable>
        ) : null}

        {faltan.length > 0 ? <EtiquetaSeccion>{t("logros.porGanar")}</EtiquetaSeccion> : null}
        {lista(faltan, (l, i) => (
          <FilaDeLogro key={l.clave} logro={l} primera={i === 0} detalle={l.umbral > 1 ? t("logros.avance", { n: l.avance, meta: l.umbral }) : undefined}>
            {l.umbral > 1 ? <Barra valor={l.avance} maximo={l.umbral} /> : null}
          </FilaDeLogro>
        ))}
      </ScrollView>
      <HojaCompartir tipo="logro" referencia={aCompartir} onCerrar={() => setACompartir(null)} />
    </PantallaEjercicios>
  );
}
