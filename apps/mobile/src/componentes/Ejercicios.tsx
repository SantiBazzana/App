import { MaterialCommunityIcons } from "@expo/vector-icons";
import { etiquetas } from "@app/shared";
import { Image } from "expo-image";
import { router, type Href } from "expo-router";
import { type ComponentProps, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUrlFoto } from "@/estado/ejercicios";
import { t } from "@/i18n/t";
import type { Ejercicio } from "@/lib/ejercicios";
import { resaltar } from "@/lib/lista-ejercicios";
import { useApariencia } from "@/tema/apariencia";
import { Boton } from "./Boton";
import { Texto } from "./Texto";

/** Vuelve atrás; sin historial (por ejemplo, al abrir un enlace en la web) va al respaldo. */
export function volver(respaldo: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(respaldo);
}

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** Botón de ícono con objetivo táctil mínimo y etiqueta accesible (D8). */
/** Acción principal fija al pie de la pantalla. */
export function PieDePantalla({ children }: { children: ReactNode }) {
  const { tokens } = useApariencia();
  return <View style={{ padding: tokens.space4, gap: tokens.space2, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>{children}</View>;
}

export function BotonIcono({
  icono,
  etiqueta,
  onPress,
  acento,
  disabled,
  testID,
}: {
  icono: NombreIcono;
  etiqueta: string;
  onPress: () => void;
  acento?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={{
        width: tokens.touchMin,
        height: tokens.touchMin,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radiusFull,
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <MaterialCommunityIcons name={icono} size={24} color={acento ? tokens.brandAccentText : tokens.colorText} />
    </Pressable>
  );
}

/** Barra superior de las pantallas de ejercicios: izquierda, título centrado y derecha. */
export function BarraNavegacion({
  titulo,
  izquierda,
  derecha,
  respaldo = "/ejercicios",
}: {
  titulo?: string;
  izquierda?: ReactNode;
  derecha?: ReactNode;
  respaldo?: Href;
}) {
  const { tokens } = useApariencia();
  const vacio = <View style={{ width: tokens.touchMin }} />;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: tokens.touchPrimary,
        paddingHorizontal: tokens.space2,
      }}
    >
      {izquierda ?? <BotonIcono icono="chevron-left" etiqueta={t("ejercicios.volver")} onPress={() => volver(respaldo)} />}
      <Texto peso="semibold" accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: "center" }}>
        {titulo ?? ""}
      </Texto>
      {derecha ?? vacio}
    </View>
  );
}

/** Contenedor de las pantallas del stack de ejercicios: fondo y área segura. */
export function PantallaEjercicios({ children, testID }: { children: ReactNode; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: tokens.colorBg }} testID={testID}>
      {children}
    </SafeAreaView>
  );
}

/** Marca de ámbito: "Personal" (acento) o "Del gimnasio" (neutra). Los globales no llevan. */
export function MarcaAmbito({ ambito }: { ambito: Ejercicio["ambito"] }) {
  const { tokens } = useApariencia();
  if (ambito === "global") return null;
  const personal = ambito === "personal";
  return (
    <View
      style={{
        paddingHorizontal: tokens.space2,
        paddingVertical: 2,
        borderRadius: tokens.radiusFull,
        backgroundColor: personal ? tokens.brandAccentSoft : tokens.colorSurface2,
      }}
    >
      <Texto tamanio="xs" peso="semibold" tono={personal ? "acento" : "muted"}>
        {t(personal ? "ejercicios.personal" : "ejercicios.delGimnasio")}
      </Texto>
    </View>
  );
}

/** Foto del ejercicio (enlace firmado) o marcador con la inicial del músculo primario. */
export function MediaEjercicio({ ejercicio, tamanio }: { ejercicio: Ejercicio; tamanio: "miniatura" | "ficha" }) {
  const { tokens } = useApariencia();
  const url = useUrlFoto(ejercicio.mediaPath);
  const inicial = etiquetas.musculo[ejercicio.musculoPrimario].charAt(0);
  const ficha = tamanio === "ficha";
  const estilo = ficha
    ? { width: "100%" as const, aspectRatio: 4 / 3, borderRadius: tokens.radiusLg }
    : { width: 44, height: 44, borderRadius: 22 };
  if (url.data) {
    return (
      <Image
        source={{ uri: url.data }}
        style={estilo}
        contentFit="cover"
        accessibilityLabel={t("fichaEjercicio.foto", { nombre: ejercicio.nombre })}
        testID="foto-ejercicio"
      />
    );
  }
  return (
    <View
      style={[estilo, { backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center", gap: tokens.space1 }]}
      accessible={ficha}
      accessibilityLabel={ficha ? t("fichaEjercicio.sinImagen") : undefined}
      testID={ficha ? "marcador-ejercicio" : undefined}
    >
      <Texto tamanio={ficha ? "display" : "md"} peso="bold" tono="acento">{inicial}</Texto>
      {ficha ? <Texto tamanio="sm" tono="muted">{t("fichaEjercicio.sinImagen")}</Texto> : null}
    </View>
  );
}

/** Fila de la biblioteca: miniatura, nombre (con la búsqueda resaltada), "Equipamiento · Músculo" y marca. */
/** Con `elegido` definido, la fila es una casilla del modo selección (C-13). */
export function FilaEjercicio({
  ejercicio,
  busqueda,
  elegido,
  onPress,
}: {
  ejercicio: Ejercicio;
  busqueda: string;
  elegido?: boolean;
  onPress: () => void;
}) {
  const { tokens } = useApariencia();
  const subtitulo = `${etiquetas.equipamiento[ejercicio.equipamiento]} · ${etiquetas.musculo[ejercicio.musculoPrimario]}`;
  return (
    <Pressable
      accessibilityRole={elegido === undefined ? "button" : "checkbox"}
      accessibilityState={elegido === undefined ? undefined : { checked: elegido }}
      accessibilityLabel={`${ejercicio.nombre}, ${subtitulo}`}
      onPress={onPress}
      testID={`ejercicio-${ejercicio.id}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary + tokens.space2,
        paddingHorizontal: tokens.space4,
        paddingVertical: tokens.space2,
        backgroundColor: pressed ? tokens.colorSurface2 : tokens.colorSurface,
        borderTopWidth: 1,
        borderTopColor: tokens.colorBorder,
      })}
    >
      <MediaEjercicio ejercicio={ejercicio} tamanio="miniatura" />
      <View style={{ flex: 1 }}>
        <Texto peso="semibold" numberOfLines={2}>
          {resaltar(ejercicio.nombre, busqueda).map((tramo, i) =>
            tramo.marcado ? (
              <Texto key={i} peso="bold" tono="acento">{tramo.texto}</Texto>
            ) : (
              tramo.texto
            ),
          )}
        </Texto>
        <Texto tamanio="sm" tono="muted" numberOfLines={1}>{subtitulo}</Texto>
      </View>
      <MarcaAmbito ambito={ejercicio.ambito} />
      {elegido === undefined ? null : (
        <MaterialCommunityIcons
          name={elegido ? "check-circle" : "circle-outline"}
          size={24}
          color={elegido ? tokens.brandAccentText : tokens.colorTextMuted}
        />
      )}
    </Pressable>
  );
}

/** Chip de filtro (D3): muestra el valor elegido y abre la hoja. */
export function ChipFiltro({ texto, activo, onPress, testID }: { texto: string; activo: boolean; onPress: () => void; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      testID={testID}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space1,
        minHeight: tokens.touchMin,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusFull,
        borderWidth: 1,
        borderColor: activo ? tokens.brandAccent : tokens.colorBorder,
        backgroundColor: activo ? tokens.brandAccentSoft : tokens.colorSurface,
      }}
    >
      <Texto tamanio="sm" peso="semibold" tono={activo ? "acento" : "normal"}>{texto}</Texto>
      <MaterialCommunityIcons name="chevron-down" size={18} color={activo ? tokens.brandAccentText : tokens.colorTextMuted} />
    </Pressable>
  );
}

/** Hoja inferior genérica (modal con fondo oscurecido). */
export function Hoja({
  visible,
  onCerrar,
  titulo,
  children,
  pie,
  testID,
}: {
  visible: boolean;
  onCerrar: () => void;
  titulo?: string;
  children: ReactNode;
  pie?: ReactNode;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCerrar}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel={t("fichaEjercicio.cancelar")} onPress={onCerrar} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: tokens.colorOverlay }} />
        <SafeAreaView
          edges={["bottom"]}
          accessibilityViewIsModal
          testID={testID}
          style={{
            maxHeight: "85%",
            backgroundColor: tokens.colorSurface,
            borderTopLeftRadius: tokens.radiusXl,
            borderTopRightRadius: tokens.radiusXl,
            padding: tokens.space4,
            gap: tokens.space3,
          }}
        >
          <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: tokens.colorBorderStrong }} />
          {titulo ? <Texto tamanio="lg" peso="bold" accessibilityRole="header">{titulo}</Texto> : null}
          <ScrollView contentContainerStyle={{ gap: tokens.space2 }}>{children}</ScrollView>
          {pie}
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** Opción seleccionable de una hoja: chip (múltiple) o fila (única). */
export function ChipOpcion({ texto, elegido, onPress }: { texto: string; elegido: boolean; onPress: () => void }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={texto}
      accessibilityState={{ checked: elegido }}
      onPress={onPress}
      style={{
        minHeight: tokens.touchMin,
        justifyContent: "center",
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusFull,
        borderWidth: 1,
        borderColor: elegido ? tokens.brandAccent : tokens.colorBorder,
        backgroundColor: elegido ? tokens.brandAccentSoft : tokens.colorSurface2,
      }}
    >
      <Texto tamanio="sm" peso={elegido ? "semibold" : "regular"} tono={elegido ? "acento" : "normal"}>{texto}</Texto>
    </Pressable>
  );
}

export function FilaOpcion({ titulo, detalle, elegido, onPress }: { titulo: string; detalle?: string; elegido: boolean; onPress: () => void }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={detalle ? `${titulo}, ${detalle}` : titulo}
      accessibilityState={{ selected: elegido }}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        minHeight: tokens.touchPrimary,
        paddingHorizontal: tokens.space2,
        borderBottomWidth: 1,
        borderBottomColor: tokens.colorBorder,
      }}
    >
      <View style={{ flex: 1 }}>
        <Texto peso={elegido ? "semibold" : "regular"}>{titulo}</Texto>
        {detalle ? <Texto tamanio="sm" tono="muted">{detalle}</Texto> : null}
      </View>
      {elegido ? <MaterialCommunityIcons name="check" size={22} color={tokens.brandAccentText} /> : null}
    </Pressable>
  );
}

/** Diálogo de confirmación centrado (borrar). */
export function Dialogo({
  visible,
  titulo,
  texto,
  confirmar,
  cargando,
  etiquetaCargando,
  cancelar,
  onConfirmar,
  onCancelar,
}: {
  visible: boolean;
  titulo: string;
  texto: string;
  confirmar: string;
  cargando?: boolean;
  etiquetaCargando?: string;
  /** Texto del botón que cierra el diálogo; por defecto, "Cancelar". */
  cancelar?: string;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const { tokens } = useApariencia();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: tokens.space6, backgroundColor: tokens.colorOverlay }}>
        <View
          accessibilityRole="alert"
          accessibilityViewIsModal
          testID="dialogo"
          style={{ width: "100%", maxWidth: 360, backgroundColor: tokens.colorSurface, borderRadius: tokens.radiusXl, padding: tokens.space5, gap: tokens.space3 }}
        >
          <Texto tamanio="lg" peso="bold">{titulo}</Texto>
          <Texto tamanio="sm" tono="muted">{texto}</Texto>
          <Boton etiqueta={confirmar} variante="peligro" cargando={cargando} etiquetaCargando={etiquetaCargando} onPress={onConfirmar} />
          <Boton etiqueta={cancelar ?? t("fichaEjercicio.cancelar")} variante="fantasma" onPress={onCancelar} />
        </View>
      </View>
    </Modal>
  );
}

/** Estado centrado (sin resultados, sin conexión, error). */
export function EstadoCentrado({ icono, titulo, texto, children, testID }: { icono: NombreIcono; titulo: string; texto: string; children?: ReactNode; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ alignItems: "center", gap: tokens.space3, paddingVertical: tokens.space10, paddingHorizontal: tokens.space6 }} testID={testID}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: tokens.colorSurface2, alignItems: "center", justifyContent: "center" }}>
        <MaterialCommunityIcons name={icono} size={30} color={tokens.colorTextMuted} />
      </View>
      <Texto tamanio="xl" peso="bold" centrado accessibilityRole="header">{titulo}</Texto>
      <Texto tamanio="sm" tono="muted" centrado style={{ maxWidth: 300 }}>{texto}</Texto>
      {children ? <View style={{ alignSelf: "stretch", gap: tokens.space2 }}>{children}</View> : null}
    </View>
  );
}
