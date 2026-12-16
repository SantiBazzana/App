import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LARGO_MINIMO_CONTRASENA } from "@app/shared";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";
import { CampoTexto, type CampoTextoProps } from "./Basicos";
import { Texto } from "./Texto";

/** Contenedor de las pantallas de acceso: área segura, teclado y "Volver". */
export function PantallaAcceso({ children, volver = t("acceso.volver"), flotante }: { children: ReactNode; volver?: string; flotante?: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: tokens.space5, gap: tokens.space4, flexGrow: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={volver}
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/bienvenida"))}
            style={{ alignSelf: "flex-start", minHeight: tokens.touchMin, justifyContent: "center" }}
          >
            <Texto tamanio="sm" tono="muted">‹ {volver}</Texto>
          </Pressable>
          {children}
        </ScrollView>
        {flotante}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Enlace de texto con área táctil de 48. */
export function Enlace({ texto, onPress, deshabilitado }: { texto: string; onPress: () => void; deshabilitado?: boolean }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: !!deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      style={{ minHeight: tokens.touchMin, justifyContent: "center", opacity: deshabilitado ? 0.45 : 1 }}
    >
      <Texto tamanio="sm" peso="semibold" tono="acento">{texto}</Texto>
    </Pressable>
  );
}

/** Campo de contraseña con "Mostrar"/"Ocultar". */
export function CampoContrasena(props: Omit<CampoTextoProps, "secureTextEntry" | "accesorio">) {
  const [visible, setVisible] = useState(false);
  const { tokens } = useApariencia();
  return (
    <CampoTexto
      {...props}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      accesorio={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? t("acceso.ocultar") : t("acceso.mostrar")}
          onPress={() => setVisible((v) => !v)}
          style={{ minHeight: tokens.touchMin, minWidth: tokens.touchMin, alignItems: "center", justifyContent: "center", paddingHorizontal: tokens.space2 }}
        >
          <Texto tamanio="sm" peso="semibold" tono="acento">{visible ? t("acceso.ocultar") : t("acceso.mostrar")}</Texto>
        </Pressable>
      }
    />
  );
}

/** Política de la contraseña a la vista mientras se escribe (mockup 3 y 6). */
export function ChecklistContrasena({ contrasena }: { contrasena: string }) {
  const reglas = [
    { texto: t("acceso.reglaLargo"), ok: contrasena.length >= LARGO_MINIMO_CONTRASENA },
    { texto: t("acceso.reglaLetra"), ok: /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(contrasena) },
    { texto: t("acceso.reglaNumero"), ok: /[0-9]/.test(contrasena) },
  ];
  return (
    <View accessibilityRole="list" testID="checklist-contrasena">
      {reglas.map((r) => (
        <Texto key={r.texto} tamanio="xs" tono={r.ok ? "exito" : "muted"} accessibilityState={{ checked: r.ok }}>
          {r.ok ? "✓" : "○"} {r.texto}
        </Texto>
      ))}
    </View>
  );
}

/** Código de 6 dígitos: un solo input (pegar y autocompletar funcionan) dibujado como 6 casillas. */
export function CampoCodigo({ valor, onCambio, error }: { valor: string; onCambio: (v: string) => void; error?: boolean }) {
  const { tokens, texto } = useApariencia();
  const [foco, setFoco] = useState(false);
  return (
    <View>
      <View style={{ flexDirection: "row", gap: tokens.space2 }} pointerEvents="none">
        {Array.from({ length: 6 }, (_, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              minHeight: 56,
              borderRadius: tokens.radiusMd,
              borderWidth: foco && i === Math.min(valor.length, 5) ? 2 : 1,
              borderColor: error ? tokens.colorDanger : foco && i === Math.min(valor.length, 5) ? tokens.brandAccent : tokens.colorBorder,
              backgroundColor: tokens.colorSurface2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Texto tamanio="2xl" peso="bold">{valor[i] ?? ""}</Texto>
          </View>
        ))}
      </View>
      <TextInput
        accessibilityLabel={t("acceso.codigo")}
        testID="campo-codigo"
        value={valor}
        onChangeText={(v) => onCambio(v.replace(/\D/g, "").slice(0, 6))}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus
        caretHidden
        style={{ position: "absolute", inset: 0, opacity: 0.01, fontSize: texto.textMd }}
      />
    </View>
  );
}

/** Separador "o" entre el formulario y los botones sociales. */
export function SeparadorO() {
  const { tokens } = useApariencia();
  const linea = { flex: 1, height: 1, backgroundColor: tokens.colorBorder };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
      <View style={linea} />
      <Texto tamanio="xs" tono="subtle" mayusculas>{t("acceso.o")}</Texto>
      <View style={linea} />
    </View>
  );
}
