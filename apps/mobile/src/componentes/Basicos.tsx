import { useState, type ReactNode } from "react";
import { Platform, Pressable, Switch, TextInput, View, type TextInputProps, type TextStyle, type ViewProps } from "react-native";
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
  /** Texto de ayuda debajo del campo, cuando no hay error. */
  ayuda?: string;
  /** Elemento a la derecha dentro del campo (por ejemplo, "Mostrar"). */
  accesorio?: ReactNode;
}

// En la web, el contorno de foco del navegador se reemplaza por el borde de acento del campo.
// `outlineStyle: "none"` es válido en react-native-web, pero los tipos de RN no lo incluyen.
const SIN_CONTORNO_WEB = { outlineStyle: "none", outlineWidth: 0 } as unknown as TextStyle;

/** Campo de texto con etiqueta y error; alto mínimo 48. */
export function CampoTexto({ etiqueta, error, accesorio, ayuda, style, onFocus, onBlur, ...props }: CampoTextoProps) {
  const { tokens, texto } = useApariencia();
  const [foco, setFoco] = useState(false);
  return (
    <View style={{ gap: tokens.space1 }}>
      <Texto tamanio="sm" peso="medium">{etiqueta}</Texto>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.touchMin,
          borderRadius: tokens.radiusMd,
          // Foco con el acento (mockup); el contorno propio del navegador se oculta en la web.
          borderWidth: foco ? 2 : 1,
          borderColor: error ? tokens.colorDanger : foco ? tokens.brandAccent : tokens.colorBorder,
          backgroundColor: tokens.colorSurface2,
          paddingRight: accesorio ? tokens.space2 : 0,
        }}
      >
        <TextInput
          accessibilityLabel={etiqueta}
          placeholderTextColor={tokens.colorTextSubtle}
          {...props}
          onFocus={(e) => {
            setFoco(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFoco(false);
            onBlur?.(e);
          }}
          style={[
            // minWidth 0: en la web el input tiene ancho propio y desbordaría las filas de dos campos.
            { flex: 1, minWidth: 0, minHeight: tokens.touchMin, paddingHorizontal: tokens.space4, color: tokens.colorText, fontSize: texto.textMd },
            Platform.OS === "web" ? SIN_CONTORNO_WEB : null,
            style,
          ]}
        />
        {accesorio}
      </View>
      {error?.trim() ? <Texto tamanio="xs" tono="peligro">{error}</Texto> : ayuda ? <Texto tamanio="xs" tono="muted">{ayuda}</Texto> : null}
    </View>
  );
}

export function Interruptor({
  valor,
  onCambio,
  etiqueta,
  deshabilitado = false,
  testID,
}: {
  valor: boolean;
  onCambio: (v: boolean) => void;
  etiqueta: string;
  deshabilitado?: boolean;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <Switch
      accessibilityLabel={etiqueta}
      accessibilityState={{ checked: valor, disabled: deshabilitado }}
      testID={testID}
      value={valor}
      disabled={deshabilitado}
      style={deshabilitado ? { opacity: 0.4 } : undefined}
      onValueChange={onCambio}
      trackColor={{ false: tokens.colorSurface3, true: tokens.brandAccent }}
      thumbColor={valor ? tokens.brandOnAccent : tokens.colorText}
      // react-native-web ignora thumbColor al estar activado y usa su verde por defecto.
      {...(Platform.OS === "web" ? ({ activeThumbColor: tokens.brandOnAccent } as object) : null)}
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
  tono?: "info" | "advertencia" | "error";
  testID?: string;
}) {
  const { tokens } = useApariencia();
  const advertencia = tono === "advertencia";
  const error = tono === "error";
  return (
    <View
      accessibilityRole={advertencia || error ? "alert" : "text"}
      testID={testID}
      style={{
        flexDirection: "row",
        gap: tokens.space3,
        padding: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusMd,
        backgroundColor: error ? tokens.colorDangerSoft : advertencia ? tokens.colorWarningSoft : tokens.colorInfoSoft,
        borderLeftWidth: 3,
        borderLeftColor: error ? tokens.colorDanger : advertencia ? tokens.colorWarning : tokens.colorInfo,
      }}
    >
      <Texto tamanio="sm">{error ? "!" : advertencia ? "⚠" : "ℹ"}</Texto>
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
