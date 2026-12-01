import type { TipoConsentimientoOpcional } from "@app/shared";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";
import { Enlace } from "./Acceso";
import { Interruptor } from "./Basicos";
import { Boton } from "./Boton";
import { Texto } from "./Texto";

/** Fila de consentimiento (mockup 1, 2, 4 y 6): título, texto, enlace opcional e interruptor. */
export function FilaConsentimiento({
  titulo,
  texto,
  valor,
  onCambio,
  primera,
  deshabilitado,
  onVerMas,
  testID,
}: {
  titulo: string;
  texto: string;
  valor: boolean;
  onCambio: (v: boolean) => void;
  primera?: boolean;
  deshabilitado?: boolean;
  onVerMas?: () => void;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: tokens.space3,
        paddingHorizontal: tokens.space4,
        paddingVertical: tokens.space3,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: tokens.colorBorder,
      }}
    >
      <View style={{ flexShrink: 1, gap: 2 }}>
        <Texto peso="semibold">{titulo}</Texto>
        <Texto tamanio="sm" tono="muted">{texto}</Texto>
        {onVerMas ? <Enlace texto={t("privacidad.verQueIncluye")} onPress={onVerMas} /> : null}
      </View>
      <Interruptor etiqueta={titulo} valor={valor} onCambio={onCambio} deshabilitado={deshabilitado} testID={testID} />
    </View>
  );
}

/** Hoja de confirmación antes de retirar un consentimiento (mockup 5). */
export function HojaRetiro({
  tipo,
  cargando,
  onConfirmar,
  onCancelar,
}: {
  tipo: TipoConsentimientoOpcional | null;
  cargando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const { tokens } = useApariencia();
  const inferior = useSafeAreaInsets().bottom;
  const textos = tipo ? {
    titulo: t(`privacidad.retiro.${tipo}.titulo`),
    texto: t(`privacidad.retiro.${tipo}.texto`),
    boton: t(`privacidad.retiro.${tipo}.boton`),
  } : null;
  return (
    <Modal visible={!!textos} transparent animationType="slide" onRequestClose={onCancelar}>
      <Pressable
        accessibilityLabel={t("privacidad.cancelar")}
        onPress={onCancelar}
        style={{ flex: 1, backgroundColor: tokens.colorOverlay, justifyContent: "flex-end" }}
      >
        {textos ? (
          <Pressable
            accessibilityViewIsModal
            onPress={() => {}}
            style={{
              backgroundColor: tokens.colorSurface,
              borderTopLeftRadius: tokens.radiusXl,
              borderTopRightRadius: tokens.radiusXl,
              padding: tokens.space4,
              paddingBottom: tokens.space6 + inferior,
              gap: tokens.space3,
            }}
          >
            <View style={{ width: 40, height: 5, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorBorderStrong, alignSelf: "center" }} />
            <Texto tamanio="lg" peso="bold" accessibilityRole="header">{textos.titulo}</Texto>
            <Texto tamanio="sm" tono="muted">{textos.texto}</Texto>
            <Boton etiqueta={textos.boton} variante="peligro" grande cargando={cargando} onPress={onConfirmar} testID="confirmar-retiro" />
            <Boton etiqueta={t("privacidad.cancelar")} variante="fantasma" onPress={onCancelar} />
          </Pressable>
        ) : null}
      </Pressable>
    </Modal>
  );
}
