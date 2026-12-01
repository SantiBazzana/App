import { type ReactNode } from "react";
import { Pressable, Switch, TextInput, View, type TextInputProps, type ViewProps } from "react-native";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "./Texto";

/** Tarjeta: superficie con borde y radio grande. */
export function Tarjeta({ style, ...props }: ViewProps) {
  const { tokens } = useApariencia();
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: tokens.colorSurface,
          borderColor: tokens.colorBorder,
          borderWidth: 1,
          borderRadius: tokens.radiusLg,
          padding: tokens.space4,
          gap: tokens.space3,
        },
        style,
      ]}
    />
  );
}

/** Lista agrupada de filas (FilaLista) con separadores. */
export function Lista({ children }: { children: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        backgroundColor: tokens.colorSurface,
        borderColor: tokens.colorBorder,
        borderWidth: 1,
        borderRadius: tokens.radiusLg,
        overflow: "hidden",
      }}
    >
      {children}
    </View>
  );
}

export interface FilaListaProps {
  titulo: string;
  subtitulo?: string;
  valor?: string;
  tono?: "normal" | "peligro";
  onPress?: () => void;
  primera?: boolean;
  /** Contenido a la derecha (selector, interruptor) o debajo si `apilado`. */
  derecha?: ReactNode;
  apilado?: boolean;
  testID?: string;
}

/** Fila de lista: alto mínimo 56; con onPress muestra un chevrón. */
export function FilaLista({ titulo, subtitulo, valor, tono = "normal", onPress, primera, derecha, apilado, testID }: FilaListaProps) {
  const { tokens } = useApariencia();
  const contenido = (
    <View
      style={{
        minHeight: tokens.touchPrimary,
        paddingHorizontal: tokens.space4,
        paddingVertical: tokens.space2,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: tokens.colorBorder,
        flexDirection: apilado ? "column" : "row",
        alignItems: apilado ? "stretch" : "center",
        justifyContent: "space-between",
        gap: tokens.space2,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        <Texto tono={tono === "peligro" ? "peligro" : "normal"}>{titulo}</Texto>
        {subtitulo ? <Texto tamanio="xs" tono="muted">{subtitulo}</Texto> : null}
      </View>
      {derecha}
      {!derecha && (valor || onPress) ? (
        <Texto tamanio="sm" tono="muted">
          {valor ?? ""}
          {onPress ? "  ›" : ""}
        </Texto>
      ) : null}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={titulo} onPress={onPress} testID={testID}>
      {contenido}
    </Pressable>
  ) : (
    <View testID={testID}>{contenido}</View>
  );
}

export interface CampoTextoProps extends TextInputProps {
  etiqueta: string;
  error?: string;
}

/** Campo de texto con etiqueta y error; alto mínimo 48. */
export function CampoTexto({ etiqueta, error, style, ...props }: CampoTextoProps) {
  const { tokens, texto } = useApariencia();
  return (
    <View style={{ gap: tokens.space1 }}>
      <Texto tamanio="sm" peso="medium">{etiqueta}</Texto>
      <TextInput
        accessibilityLabel={etiqueta}
        placeholderTextColor={tokens.colorTextSubtle}
        {...props}
        style={[
          {
            minHeight: tokens.touchMin,
            paddingHorizontal: tokens.space4,
            borderRadius: tokens.radiusMd,
            borderWidth: 1,
            borderColor: error ? tokens.colorDanger : tokens.colorBorder,
            backgroundColor: tokens.colorSurface2,
            color: tokens.colorText,
            fontSize: texto.textMd,
          },
          style,
        ]}
      />
      {error ? <Texto tamanio="xs" tono="peligro">{error}</Texto> : null}
    </View>
  );
}

export function Interruptor({ valor, onCambio, etiqueta }: { valor: boolean; onCambio: (v: boolean) => void; etiqueta: string }) {
  const { tokens } = useApariencia();
  return (
    <Switch
      accessibilityLabel={etiqueta}
      value={valor}
      onValueChange={onCambio}
      trackColor={{ false: tokens.colorSurface3, true: tokens.brandAccent }}
      thumbColor={valor ? tokens.brandOnAccent : tokens.colorText}
    />
  );
}

export interface OpcionSegmento<T extends string | number> {
  valor: T;
  etiqueta: string;
  etiquetaAccesible?: string;
}

/** Selector segmentado: cada opción con alto mínimo 48. */
export function SelectorSegmentado<T extends string | number>({
  opciones,
  seleccionado,
  onCambio,
  etiqueta,
  deshabilitado = false,
}: {
  opciones: readonly OpcionSegmento<T>[];
  seleccionado: T;
  onCambio: (v: T) => void;
  etiqueta: string;
  deshabilitado?: boolean;
}) {
  const { tokens } = useApariencia();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={etiqueta}
      style={{ flexDirection: "row", backgroundColor: tokens.colorSurface2, borderRadius: tokens.radiusMd, padding: 3, gap: 2, alignSelf: "flex-start" }}
    >
      {opciones.map((o) => {
        const activa = o.valor === seleccionado;
        return (
          <Pressable
            key={String(o.valor)}
            accessibilityRole="radio"
            accessibilityLabel={o.etiquetaAccesible ?? o.etiqueta}
            accessibilityState={{ selected: activa, disabled: deshabilitado }}
            disabled={deshabilitado}
            onPress={() => onCambio(o.valor)}
            style={{
              opacity: deshabilitado ? 0.5 : 1,
              minHeight: tokens.touchMin,
              minWidth: tokens.touchMin,
              paddingHorizontal: tokens.space3,
              borderRadius: tokens.radiusMd - 2,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: activa ? tokens.brandAccent : "transparent",
            }}
          >
            <Texto tamanio="sm" peso="semibold" tono={activa ? "sobreAcento" : "muted"}>
              {o.etiqueta}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Estado vacío: ícono en círculo con el acento, título, texto y acciones. */
export function EstadoVacio({ icono, titulo, texto, children }: { icono: ReactNode; titulo: string; texto: string; children?: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        alignItems: "center",
        gap: tokens.space3,
        paddingVertical: tokens.space6,
        paddingHorizontal: tokens.space4,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: tokens.colorBorderStrong,
        borderRadius: tokens.radiusLg,
      }}
    >
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
        {icono}
      </View>
      <Texto tamanio="lg" peso="bold" centrado>{titulo}</Texto>
      <Texto tamanio="sm" tono="muted" centrado style={{ maxWidth: 280 }}>{texto}</Texto>
      {children ? <View style={{ alignSelf: "stretch", gap: tokens.space3 }}>{children}</View> : null}
    </View>
  );
}

/** Aviso informativo (borde izquierdo de color info). */
export function Aviso({
  texto,
  titulo,
  tono = "info",
  testID,
}: {
  texto: string;
  titulo?: string;
  tono?: "info" | "advertencia";
  testID?: string;
}) {
  const { tokens } = useApariencia();
  const advertencia = tono === "advertencia";
  return (
    <View
      accessibilityRole={advertencia ? "alert" : "text"}
      testID={testID}
      style={{
        flexDirection: "row",
        gap: tokens.space3,
        padding: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusMd,
        backgroundColor: advertencia ? tokens.colorWarningSoft : tokens.colorInfoSoft,
        borderLeftWidth: 3,
        borderLeftColor: advertencia ? tokens.colorWarning : tokens.colorInfo,
      }}
    >
      <Texto tamanio="sm">{advertencia ? "⚠" : "ℹ"}</Texto>
      <View style={{ flexShrink: 1 }}>
        {titulo ? <Texto tamanio="sm" peso="bold">{titulo}</Texto> : null}
        <Texto tamanio="sm">{texto}</Texto>
      </View>
    </View>
  );
}

/** Etiqueta de sección (MAYÚSCULAS, tono tenue). */
export function EtiquetaSeccion({ children }: { children: string }) {
  return (
    <Texto tamanio="xs" tono="subtle" peso="semibold" mayusculas>
      {children}
    </Texto>
  );
}

/** Chip (sedes): con acento o neutro. */
export function Chip({ texto, acento }: { texto: string; acento?: boolean }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        minHeight: 32,
        justifyContent: "center",
        paddingHorizontal: tokens.space3,
        borderRadius: tokens.radiusFull,
        backgroundColor: acento ? tokens.brandAccentSoft : tokens.colorSurface2,
      }}
    >
      <Texto tamanio="sm" peso={acento ? "semibold" : "regular"} tono={acento ? "acento" : "normal"}>
        {texto}
      </Texto>
    </View>
  );
}
