import { useState } from "react";
import { Modal, View } from "react-native";
import { useApariencia } from "@/tema/apariencia";
import { Boton } from "../Boton";
import { Texto } from "../Texto";

interface Accion {
  etiqueta: string;
  onPress: () => void | Promise<void>;
  testID?: string;
}

/**
 * Diálogo centrado de la sesión (terminar, descartar, sesión en curso): una acción principal y, según
 * el caso, una secundaria, una de peligro y cancelar. Mientras corre una acción, ninguna se puede tocar.
 */
export function DialogoSesion({
  visible,
  titulo,
  texto,
  primario,
  secundario,
  peligro,
  cancelar,
  testID,
}: {
  visible: boolean;
  titulo: string;
  texto: string;
  primario?: Accion;
  secundario?: Accion;
  peligro?: Accion;
  cancelar?: Accion;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  const [corriendo, setCorriendo] = useState<string | null>(null);
  const correr = (a: Accion) => async () => {
    setCorriendo(a.etiqueta);
    try {
      await a.onPress();
    } finally {
      setCorriendo(null);
    }
  };
  const boton = (a: Accion | undefined, variante: "primario" | "secundario" | "peligro" | "fantasma") =>
    a ? (
      <Boton
        etiqueta={a.etiqueta}
        variante={variante}
        cargando={corriendo === a.etiqueta}
        disabled={corriendo !== null && corriendo !== a.etiqueta}
        onPress={() => void correr(a)()}
        testID={a.testID}
      />
    ) : null;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => cancelar && void cancelar.onPress()}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: tokens.space6, backgroundColor: tokens.colorOverlay }}>
        <View
          accessibilityRole="alert"
          accessibilityViewIsModal
          testID={testID ?? "dialogo-sesion"}
          style={{ width: "100%", maxWidth: 360, backgroundColor: tokens.colorSurface, borderRadius: tokens.radiusXl, padding: tokens.space5, gap: tokens.space3 }}
        >
          <Texto tamanio="lg" peso="bold">{titulo}</Texto>
          <Texto tamanio="sm" tono="muted">{texto}</Texto>
          {boton(primario, "primario")}
          {boton(secundario, "secundario")}
          {boton(peligro, "peligro")}
          {boton(cancelar, "fantasma")}
        </View>
      </View>
    </Modal>
  );
}
