import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { useSesionEnCurso } from "@/estado/offline";
import { abrirSesion, useAvisoSesion, useDescanso } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "../Texto";
import { Cronometro, CuentaRegresiva } from "./Descanso";

/** Barra fija sobre las pestañas con la sesión en curso (D2): título, tiempo y descanso; la abre al tocarla. */
export function BarraSesionEnCurso() {
  const { tokens } = useApariencia();
  const enCurso = useSesionEnCurso();
  const sesion = enCurso.data ?? null;
  const descanso = useDescanso(sesion?.id ?? null);
  if (!sesion) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("sesion.barra", { titulo: sesion.titulo })}
      onPress={abrirSesion}
      testID="barra-sesion-en-curso"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        marginHorizontal: tokens.space3,
        marginBottom: tokens.space2,
        paddingVertical: tokens.space2,
        paddingLeft: tokens.space4,
        paddingRight: tokens.space3,
        minHeight: tokens.touchPrimary,
        borderRadius: tokens.radiusLg,
        backgroundColor: tokens.brandAccent,
      }}
    >
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tokens.brandOnAccent }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto peso="bold" tono="sobreAcento" numberOfLines={1}>{sesion.titulo}</Texto>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Cronometro inicio={sesion.inicio} tamanio="xs" tono="sobreAcento" />
          {descanso.estado ? (
            <>
              <Texto tamanio="xs" tono="sobreAcento">{` · ${t("sesion.descanso.tituloManual").toLowerCase()} `}</Texto>
              <CuentaRegresiva estado={descanso.estado} onFin={descanso.terminado} tamanio="xs" tono="sobreAcento" />
            </>
          ) : null}
        </View>
      </View>
      <MaterialCommunityIcons name="chevron-up" size={24} color={tokens.brandOnAccent} />
    </Pressable>
  );
}


/** "Entrenamiento guardado" al volver de la sesión (D3); se va solo. */
export function AvisoSesion() {
  const { tokens } = useApariencia();
  const { aviso, cerrar } = useAvisoSesion();
  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(cerrar, 4000);
    return () => clearTimeout(id);
  }, [aviso, cerrar]);
  if (!aviso) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID="aviso-sesion"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space2,
        marginHorizontal: tokens.space4,
        marginBottom: tokens.space2,
        paddingVertical: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusMd,
        backgroundColor: tokens.colorText,
      }}
    >
      <MaterialCommunityIcons name="check" size={18} color={tokens.colorBg} />
      <Texto tamanio="sm" peso="semibold" style={{ color: tokens.colorBg, flexShrink: 1 }}>{aviso}</Texto>
    </View>
  );
}
