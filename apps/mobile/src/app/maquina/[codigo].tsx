import { MaterialCommunityIcons } from "@expo/vector-icons";
import { etiquetas } from "@app/shared";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, EstadoCentrado, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useAccionesOffline, useSesionEnCurso } from "@/estado/offline";
import { usePreferencias } from "@/estado/preferencias";
import { abrirSesion, useEmpezarSesion } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { codigoDeErrorEscaneo, escanearMaquina, textoUltimaVez, urlDeFotoDeMaquina, type Escaneo } from "@/lib/maquinas";
import { useApariencia } from "@/tema/apariencia";

/** Ficha de la máquina escaneada (C-38, mockups 10 y 11): ejercicios, último registro y empezar. */
export default function Maquina() {
  const { tokens } = useApariencia();
  const { codigo = "" } = useLocalSearchParams<{ codigo?: string }>();
  const consulta = useQuery({
    queryKey: ["maquina", codigo],
    // Sin red, la consulta no se pausa: falla y se muestra "Necesitás conexión" (mockup 11).
    networkMode: "always",
    queryFn: () => escanearMaquina(codigo),
    retry: false,
  });

  const barra = <BarraNavegacion titulo={t("maquina.titulo")} respaldo="/entrenamiento" />;

  if (consulta.isPending) {
    return (
      <PantallaEjercicios testID="maquina-cargando">
        {barra}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: tokens.space3 }}>
          <ActivityIndicator color={tokens.brandAccent} />
          <Texto tono="muted">{t("maquina.cargando")}</Texto>
        </View>
      </PantallaEjercicios>
    );
  }

  if (consulta.isError) {
    const error = codigoDeErrorEscaneo(consulta.error);
    const otraVez = () => router.replace("/maquina/escanear");
    const estados = {
      MAQUINA_INEXISTENTE: { icono: "qrcode-remove", titulo: t("maquina.inexistenteTitulo"), texto: t("maquina.inexistenteTexto"), accion: t("maquina.escanearOtra"), alTocar: otraVez },
      MODULO_NO_HABILITADO: { icono: "qrcode-remove", titulo: t("maquina.moduloTitulo"), texto: t("maquina.moduloTexto"), accion: null, alTocar: otraVez },
      SIN_CONEXION: { icono: "wifi-off", titulo: t("maquina.sinConexionTitulo"), texto: t("maquina.sinConexionTexto"), accion: t("maquina.reintentar"), alTocar: () => void consulta.refetch() },
      DESCONOCIDO: { icono: "alert-circle-outline", titulo: t("maquina.errorTitulo"), texto: t("maquina.errorTexto"), accion: t("maquina.reintentar"), alTocar: () => void consulta.refetch() },
    } as const;
    const e = estados[error];
    return (
      <PantallaEjercicios testID={`maquina-error-${error}`}>
        {barra}
        <EstadoCentrado icono={e.icono} titulo={e.titulo} texto={e.texto}>
          {e.accion ? <Boton etiqueta={e.accion} variante="secundario" onPress={e.alTocar} /> : null}
        </EstadoCentrado>
      </PantallaEjercicios>
    );
  }

  return <FichaDeMaquina escaneo={consulta.data} barra={barra} />;
}

function FichaDeMaquina({ escaneo, barra }: { escaneo: Escaneo; barra: React.ReactNode }) {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const { cadena, recargar } = useCadenaDeLaApp();
  const sesionNueva = useEmpezarSesion();
  const enCurso = useSesionEnCurso();
  const acciones = useAccionesOffline();
  const [sumando, setSumando] = useState(false);
  const { maquina, sede, ejercicios } = escaneo;
  const foto = urlDeFotoDeMaquina(maquina.foto_path);

  // La base suma la sede a las habituales del socio (spec "Sede habitual por máquina"): se avisa una vez
  // y se recarga la cadena para que la app la vea.
  const [sumoSede] = useState(() => !!cadena?.roles.includes("socio") && !cadena.sedes.some((s) => s.id === sede.id));
  useEffect(() => {
    if (sumoSede) recargar();
  }, [sumoSede, recargar]);

  const plan = ejercicios.map((e) => ({ ejercicioId: e.id, tipoEjercicio: e.tipo }));
  const actual = enCurso.data;

  const sumarALaSesion = async () => {
    if (!actual || !acciones || sumando) return;
    setSumando(true);
    try {
      for (const ej of plan) await acciones.agregarEjercicio(actual.id, ej);
      abrirSesion();
    } finally {
      setSumando(false);
    }
  };

  return (
    <PantallaEjercicios testID="ficha-maquina">
      {barra}
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
          {foto ? (
            <Image source={{ uri: foto }} style={{ width: 56, height: 56, borderRadius: tokens.radiusMd }} contentFit="cover" accessibilityLabel={t("maquina.fotoDe", { nombre: maquina.nombre })} />
          ) : (
            <View style={{ width: 56, height: 56, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2, alignItems: "center", justifyContent: "center" }}>
              <MaterialCommunityIcons name="weight-lifter" size={28} color={tokens.colorTextMuted} />
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <Texto tamanio="xl" peso="bold" accessibilityRole="header">{maquina.nombre}</Texto>
            <Texto tamanio="sm" tono="muted">{maquina.ubicacion ? t("maquina.sede", { sede: sede.nombre, ubicacion: maquina.ubicacion }) : sede.nombre}</Texto>
          </View>
        </View>

        {ejercicios.length === 0 ? (
          <Aviso tono="info" texto={t("maquina.sinEjercicios")} />
        ) : (
          <View style={{ borderRadius: tokens.radiusLg, backgroundColor: tokens.colorSurface, borderWidth: 1, borderColor: tokens.colorBorder }}>
            {ejercicios.map((e, i) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                accessibilityLabel={e.nombre}
                onPress={() => router.push({ pathname: "/ejercicios/[id]", params: { id: e.id } })}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.space3,
                  padding: tokens.space3,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: tokens.colorBorder,
                  backgroundColor: pressed ? tokens.colorSurface2 : "transparent",
                })}
                testID={`ejercicio-maquina-${e.id}`}
              >
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
                  <Texto peso="bold" tono="acento">{etiquetas.musculo[e.musculo].charAt(0)}</Texto>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Texto peso="semibold">{e.nombre}</Texto>
                  <Texto tamanio="sm" tono="muted">{textoUltimaVez(e.ultimo, e.tipo, preferencias.unidadPeso)}</Texto>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={22} color={tokens.colorTextMuted} />
              </Pressable>
            ))}
          </View>
        )}

        {sumoSede ? <Texto tamanio="xs" tono="muted" testID="sede-sumada">{t("maquina.sedeSumada", { sede: sede.nombre })}</Texto> : null}

        {ejercicios.length > 0 ? (
          <View style={{ gap: tokens.space2 }}>
            <Boton
              etiqueta={t("maquina.empezar")}
              grande
              disabled={!sesionNueva.disponible}
              onPress={() => sesionNueva.empezar({ titulo: maquina.nombre, sedeId: sede.id, ejercicios: plan })}
              testID="empezar-con-maquina"
            />
            {actual ? (
              <Boton etiqueta={t("maquina.sumarASesion")} variante="secundario" cargando={sumando} disabled={!sesionNueva.disponible} onPress={() => void sumarALaSesion()} testID="sumar-a-sesion" />
            ) : null}
          </View>
        ) : null}
        {sesionNueva.dialogo}
      </ScrollView>
    </PantallaEjercicios>
  );
}
