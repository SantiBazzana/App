import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Aviso, EstadoVacio, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { SafeAreaView } from "react-native-safe-area-context";
import { BarraNavegacion, Hoja, PieDePantalla } from "@/componentes/Ejercicios";
import { EstadoLectura, TarjetaPublicacion } from "@/componentes/social/Piezas";
import { Texto } from "@/componentes/Texto";
import { usePreferencias } from "@/estado/preferencias";
import { useAccionSocial, useFeedSocial, useMiPerfilSocial } from "@/estado/social";
import { t } from "@/i18n/t";
import { borrarPublicacion, textoDeErrorSocial } from "@/lib/social";
import { useApariencia } from "@/tema/apariencia";

const MITAD = { flexGrow: 1, flexBasis: "45%" } as const;
const dia = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });

/** Social (C-46, mockups 2, 6 y 7), pestaña desde C-56: sin activar explica qué es; activo, es el feed. */
export default function PantallaSocial() {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const perfil = useMiPerfilSocial();
  const feed = useFeedSocial(!!perfil.data);
  const [aBorrar, setABorrar] = useState<string | null>(null);
  const borrar = useAccionSocial((_g, id: string) => borrarPublicacion(id), () => setABorrar(null));
  const publicaciones = feed.data?.pages.flat() ?? [];
  const yo = perfil.data;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: tokens.colorBg }} testID="pantalla-social">
      <BarraNavegacion titulo={t("social.titulo")} izquierda={<View style={{ width: tokens.touchMin }} />} />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        {perfil.data === undefined ? <EstadoLectura consulta={perfil} /> : null}

        {perfil.data === null ? (
          <>
            <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("social.introTitulo")}</Texto>
            <Texto tono="muted">{t("social.introTexto")}</Texto>
            <Tarjeta style={{ gap: tokens.space2 }}>
              <Texto peso="bold">{t("social.venTitulo")}</Texto>
              <Texto tamanio="sm">{t("social.venAlias")}</Texto>
              <Texto tamanio="sm">{t("social.venCompartido")}</Texto>
            </Tarjeta>
            <Tarjeta style={{ gap: tokens.space2 }}>
              <Texto peso="bold">{t("social.nuncaTitulo")}</Texto>
              <Texto tamanio="sm">{t("social.nuncaIdentidad")}</Texto>
              <Texto tamanio="sm">{t("social.nuncaNutricion")}</Texto>
              <Texto tamanio="sm">{t("social.nuncaCuerpo")}</Texto>
            </Tarjeta>
          </>
        ) : null}

        {yo ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
              <Boton style={MITAD} etiqueta={t("social.buscar")} variante="secundario" icono="magnify" onPress={() => router.push("/social/buscar")} testID="ir-buscar" />
              <Boton
                style={MITAD}
                etiqueta={yo.seguidores === 1 ? t("social.unSeguidor") : t("social.nSeguidores", { n: yo.seguidores })}
                variante="secundario"
                onPress={() => router.push({ pathname: "/social/lista", params: { lado: "seguidores" } })}
                testID="ir-seguidores"
              />
              <Boton
                style={MITAD}
                etiqueta={t("social.nSiguiendo", { n: yo.seguidos })}
                variante="secundario"
                onPress={() => router.push({ pathname: "/social/lista", params: { lado: "seguidos" } })}
                testID="ir-siguiendo"
              />
              <Boton style={MITAD} etiqueta={t("social.ajustesCorto")} variante="secundario" icono="cog-outline" onPress={() => router.push("/social/ajustes")} testID="ajustes-social" />
            </View>
            {!feed.data ? <EstadoLectura consulta={feed} /> : null}
            {feed.data && publicaciones.length === 0 ? (
              <EstadoVacio
                icono={<MaterialCommunityIcons name="account-group-outline" size={36} color={tokens.colorTextMuted} />}
                titulo={t("social.feedVacioTitulo")}
                texto={t("social.feedVacioTexto")}
              >
              </EstadoVacio>
            ) : null}
            {publicaciones.map((p) => (
              <TarjetaPublicacion
                key={p.id}
                alias={p.alias}
                cuando={dia.format(new Date(p.creadoEn))}
                unidad={preferencias.unidadPeso}
                contenido={p}
                testID={`publicacion-${p.id}`}
              >
                {p.mia ? <Boton etiqueta={t("social.borrarPublicacion")} variante="fantasma" onPress={() => setABorrar(p.id)} testID={`borrar-${p.id}`} /> : null}
              </TarjetaPublicacion>
            ))}
            {feed.hasNextPage ? (
              <Boton etiqueta={t("social.verMas")} variante="secundario" cargando={feed.isFetchingNextPage} onPress={() => void feed.fetchNextPage()} testID="ver-mas" />
            ) : null}
          </>
        ) : null}
      </ScrollView>
      {perfil.data === null ? (
        <PieDePantalla>
          <Boton etiqueta={t("social.activarSocial")} grande onPress={() => router.push("/social/activar")} testID="activar-social" />
        </PieDePantalla>
      ) : null}
      {yo && feed.data && publicaciones.length === 0 ? (
        <PieDePantalla>
          <Boton etiqueta={t("social.buscarSocios")} grande onPress={() => router.push("/social/buscar")} />
        </PieDePantalla>
      ) : null}

      <Hoja visible={!!aBorrar} onCerrar={() => setABorrar(null)} titulo={t("social.borrarTitulo")}>
        <Texto tono="muted">{t("social.borrarTexto")}</Texto>
        {borrar.error ? <Aviso tono="error" texto={textoDeErrorSocial(borrar.error)} /> : null}
        <Boton etiqueta={t("social.borrarPublicacion")} variante="peligro" cargando={borrar.isPending} onPress={() => borrar.mutate(aBorrar!)} testID="confirmar-borrar" />
        <Boton etiqueta={t("social.cancelar")} variante="fantasma" onPress={() => setABorrar(null)} />
      </Hoja>
    </SafeAreaView>
  );
}
