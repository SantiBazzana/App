import { MaterialCommunityIcons } from "@expo/vector-icons";
import { etiquetas, type MusculoTrabajado, type TipoRecord } from "@app/shared";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Animated, Image, Pressable, View } from "react-native";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "./Texto";

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** Tarjeta con título en mayúsculas (mockups 1, 2 y 7). */
export function TarjetaResumen({
  titulo,
  derecha,
  destacada,
  children,
  testID,
}: {
  titulo: string;
  derecha?: string;
  destacada?: boolean;
  children: ReactNode;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <View
      testID={testID}
      style={{
        backgroundColor: destacada ? tokens.brandAccentSoft : tokens.colorSurface,
        borderColor: destacada ? tokens.brandAccent : tokens.colorBorder,
        borderWidth: 1,
        borderRadius: tokens.radiusLg,
        padding: tokens.space4,
        gap: tokens.space3,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Texto tamanio="xs" peso="semibold" tono={destacada ? "acento" : "subtle"} mayusculas accessibilityRole="header">
          {titulo}
        </Texto>
        {derecha ? <Texto tamanio="xs" tono="subtle">{derecha}</Texto> : null}
      </View>
      {children}
    </View>
  );
}

/** Una métrica de la grilla 2 × 2 (duración, volumen, series, récords). */
export function Metrica({
  etiqueta,
  valor,
  unidad,
  destacada,
  apagada,
  testID,
}: {
  etiqueta: string;
  valor: string;
  unidad?: string;
  destacada?: boolean;
  apagada?: boolean;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`${etiqueta}: ${valor}${unidad ? ` ${unidad}` : ""}`}
      style={{
        flexBasis: "47%",
        flexGrow: 1,
        backgroundColor: destacada ? tokens.brandAccentSoft : tokens.colorSurface,
        borderColor: destacada ? tokens.brandAccent : tokens.colorBorder,
        borderWidth: 1,
        borderRadius: tokens.radiusLg,
        paddingVertical: tokens.space3,
        paddingHorizontal: tokens.space4,
      }}
    >
      <Texto tamanio="xs" tono={destacada ? "acento" : "muted"}>{etiqueta}</Texto>
      <Texto tamanio="xl" peso="bold" tono={destacada ? "acento" : apagada ? "subtle" : "normal"} style={{ fontVariant: ["tabular-nums"] }}>
        {valor}
        {unidad ? <Texto tamanio="sm" peso="semibold" tono="muted">{` ${unidad}`}</Texto> : null}
      </Texto>
    </View>
  );
}

/** Barras de músculos trabajados; el ancho es relativo al músculo con más series. */
export function MusculosTrabajados({ musculos }: { musculos: readonly MusculoTrabajado[] }) {
  const { tokens } = useApariencia();
  const maximo = Math.max(1, ...musculos.map((m) => m.series));
  const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
  return (
    <View style={{ gap: tokens.space2 }}>
      {musculos.map((m) => (
        <View key={m.musculo} testID={`musculo-${m.musculo}`} style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
          <Texto tamanio="sm" style={{ width: 104 }} numberOfLines={1}>{etiquetas.musculo[m.musculo]}</Texto>
          <View style={{ flex: 1, height: tokens.space2, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorSurface2, overflow: "hidden" }}>
            <View
              style={{
                width: `${Math.round((m.series / maximo) * 100)}%`,
                height: "100%",
                borderRadius: tokens.radiusFull,
                backgroundColor: tokens.brandAccent,
                // Lo que suman solo los secundarios (series no enteras) va en un tono más suave.
                opacity: Number.isInteger(m.series) ? 1 : 0.55,
              }}
            />
          </View>
          <Texto tamanio="sm" tono="muted" style={{ width: 36, textAlign: "right", fontVariant: ["tabular-nums"] }}>
            {numero.format(m.series)}
          </Texto>
        </View>
      ))}
    </View>
  );
}

export interface RecordVista {
  ejercicioId: string;
  tipoRecord: TipoRecord;
  nombre: string;
  valor: string;
}

/**
 * Récords confirmados (mockup 1). Aparecen con una entrada breve; con "reducir movimiento" se
 * muestran sin movimiento (design D8).
 */
export function ListaRecords({ records, sinMovimiento }: { records: readonly RecordVista[]; sinMovimiento: boolean }) {
  const { tokens } = useApariencia();
  const [entrada] = useState(() => new Animated.Value(sinMovimiento ? 1 : 0));
  useEffect(() => {
    if (sinMovimiento) {
      entrada.setValue(1);
      return;
    }
    Animated.spring(entrada, { toValue: 1, useNativeDriver: true, friction: 6, tension: 80 }).start();
  }, [entrada, sinMovimiento]);
  const estilo = sinMovimiento
    ? undefined
    : { opacity: entrada, transform: [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] };
  return (
    <Animated.View style={estilo} testID={sinMovimiento ? "records-sin-movimiento" : "records-animados"}>
      <TarjetaResumen titulo={t("resumen.recordsTitulo")} destacada>
        {records.map((r) => (
          <View
            key={`${r.ejercicioId}-${r.tipoRecord}`}
            testID={`record-${r.ejercicioId}-${r.tipoRecord}`}
            accessible
            style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}
          >
            <View style={{ width: 40, height: 40, borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccent, alignItems: "center", justifyContent: "center" }}>
              <MaterialCommunityIcons name="trophy-outline" size={20} color={tokens.brandOnAccent} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Texto peso="semibold" numberOfLines={1}>{r.nombre}</Texto>
              <Texto tamanio="xs" tono="muted">{t(`resumen.tipoRecord.${r.tipoRecord}`)}</Texto>
            </View>
            <Texto tamanio="lg" peso="bold" tono="acento" style={{ fontVariant: ["tabular-nums"] }}>{r.valor}</Texto>
          </View>
        ))}
      </TarjetaResumen>
    </Animated.View>
  );
}

/** Fila con un ícono redondo y un texto (récords pendientes, buscando, sin novedades). */
export function FilaEstado({ icono, cargando, texto, testID }: { icono?: NombreIcono; cargando?: boolean; texto: string; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <View testID={testID} style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
      <View style={{ width: 40, height: 40, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorSurface2, alignItems: "center", justifyContent: "center" }}>
        {cargando ? <ActivityIndicator color={tokens.brandAccentText} /> : <MaterialCommunityIcons name={icono ?? "cloud-outline"} size={20} color={tokens.colorTextMuted} />}
      </View>
      <Texto tamanio="sm" tono="muted" style={{ flex: 1 }}>{texto}</Texto>
    </View>
  );
}

/** Foto del entrenamiento: botón para agregar, o la foto con "Cambiar" y "Quitar" (mockups 2, 5 y 7). */
export function FotoResumen({
  uri,
  pendiente,
  onElegir,
  onQuitar,
}: {
  uri: string | null;
  pendiente: boolean;
  onElegir: () => void;
  onQuitar: () => void;
}) {
  const { tokens } = useApariencia();
  if (!uri) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("resumen.agregarFoto")}
        onPress={onElegir}
        testID="agregar-foto"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space3,
          minHeight: 72,
          padding: tokens.space3,
          borderRadius: tokens.radiusMd,
          borderWidth: 1,
          borderStyle: "dashed",
          borderColor: tokens.colorBorderStrong,
        }}
      >
        <View style={{ width: 48, height: 48, borderRadius: tokens.radiusMd, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
          <MaterialCommunityIcons name="camera-outline" size={22} color={tokens.brandAccentText} />
        </View>
        <Texto tamanio="sm" peso="semibold" tono="acento" style={{ flex: 1 }}>{t("resumen.agregarFoto")}</Texto>
      </Pressable>
    );
  }
  const chip = { flexDirection: "row" as const, alignItems: "center" as const, gap: tokens.space1, minHeight: tokens.touchMin, paddingHorizontal: tokens.space3, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorOverlay };
  return (
    <View style={{ height: 180, borderRadius: tokens.radiusMd, overflow: "hidden", backgroundColor: tokens.colorSurface2 }} testID="foto-resumen">
      <Image source={{ uri }} style={{ width: "100%", height: "100%" }} accessibilityIgnoresInvertColors />
      {pendiente ? (
        <View testID="foto-pendiente" style={{ position: "absolute", left: tokens.space2, top: tokens.space2, ...chip, minHeight: 0, paddingVertical: 2 }}>
          <MaterialCommunityIcons name="cloud-upload-outline" size={14} color={tokens.colorText} />
          <Texto tamanio="xs">{t("resumen.fotoPendiente")}</Texto>
        </View>
      ) : null}
      <View style={{ position: "absolute", right: tokens.space2, bottom: tokens.space2, flexDirection: "row", gap: tokens.space2 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("resumen.cambiarFoto")} onPress={onElegir} style={chip} testID="cambiar-foto">
          <MaterialCommunityIcons name="pencil-outline" size={16} color={tokens.colorText} />
          <Texto tamanio="xs" peso="semibold">{t("resumen.cambiarFoto")}</Texto>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("resumen.quitarFoto")} onPress={onQuitar} style={chip} testID="quitar-foto">
          <MaterialCommunityIcons name="trash-can-outline" size={16} color={tokens.colorText} />
          <Texto tamanio="xs" peso="semibold">{t("resumen.quitar")}</Texto>
        </Pressable>
      </View>
    </View>
  );
}

/** Línea de ayuda con ícono, debajo de un control. */
export function NotaConIcono({ icono, texto }: { icono: NombreIcono; texto: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", gap: tokens.space2, alignItems: "flex-start" }}>
      <MaterialCommunityIcons name={icono} size={16} color={tokens.colorTextMuted} style={{ marginTop: 2 }} />
      <Texto tamanio="xs" tono="muted" style={{ flex: 1 }}>{texto}</Texto>
    </View>
  );
}
