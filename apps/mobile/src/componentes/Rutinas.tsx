import { MaterialCommunityIcons } from "@expo/vector-icons";
import { etiquetas, resumenObjetivos, segmentosDeRutina, type UnidadPeso } from "@app/shared";
import { Image } from "expo-image";
import { useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { useUrlFoto } from "@/estado/ejercicios";
import { t } from "@/i18n/t";
import type { EjercicioEnRutina, InfoEjercicio } from "@/lib/rutinas";
import { useApariencia } from "@/tema/apariencia";
import { CampoTexto } from "./Basicos";
import { Boton } from "./Boton";
import { Texto } from "./Texto";

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** Etiqueta chica: entrenador (éxito), neutra (solo lectura, origen) o peligro (borrado). */
export function Etiqueta({ texto, tono = "neutra" }: { texto: string; tono?: "entrenador" | "neutra" | "acento" | "peligro" }) {
  const { tokens } = useApariencia();
  const fondo = { entrenador: tokens.colorSuccessSoft, neutra: tokens.colorSurface2, acento: tokens.brandAccentSoft, peligro: tokens.colorDangerSoft }[tono];
  const color = { entrenador: "exito", neutra: "muted", acento: "acento", peligro: "peligro" } as const;
  return (
    <View style={{ alignSelf: "flex-start", paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusFull, backgroundColor: fondo }}>
      <Texto tamanio="xs" peso="semibold" tono={color[tono]}>{texto}</Texto>
    </View>
  );
}

/** Círculo con la inicial del autor (entrenador). */
export function Avatar({ nombre }: { nombre: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: tokens.colorSuccessSoft }}>
      <Texto tamanio="xs" peso="bold" tono="exito">{nombre.charAt(0).toUpperCase()}</Texto>
    </View>
  );
}

/** Fila de una rutina: nombre, resumen y a la derecha una etiqueta o el chevrón. */
export function FilaRutina({
  nombre,
  subtitulo,
  derecha,
  onPress,
  primera,
  testID,
}: {
  nombre: string;
  subtitulo: string;
  derecha?: ReactNode;
  onPress: () => void;
  primera?: boolean;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nombre}, ${subtitulo}`}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: 64,
        paddingHorizontal: tokens.space4,
        paddingVertical: tokens.space2,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: tokens.colorBorder,
        backgroundColor: pressed ? tokens.colorSurface2 : "transparent",
      })}
    >
      <View style={{ flex: 1 }}>
        <Texto peso="semibold" numberOfLines={1}>{nombre}</Texto>
        <Texto tamanio="xs" tono="muted" numberOfLines={1}>{subtitulo}</Texto>
      </View>
      {derecha ?? <MaterialCommunityIcons name="chevron-right" size={22} color={tokens.colorTextMuted} />}
    </Pressable>
  );
}

/** Encabezado plegable de una carpeta, con su menú. */
export function EncabezadoCarpeta({
  nombre,
  cantidad,
  abierta,
  onAlternar,
  onOpciones,
  primera,
}: {
  nombre: string;
  cantidad: number;
  abierta: boolean;
  onAlternar: () => void;
  onOpciones?: () => void;
  primera?: boolean;
}) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: tokens.colorSurface2,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: tokens.colorBorder,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(abierta ? "entrenamiento.plegarCarpeta" : "entrenamiento.desplegarCarpeta", { nombre })}
        accessibilityState={{ expanded: abierta }}
        onPress={onAlternar}
        onLongPress={onOpciones}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: 52, paddingLeft: tokens.space4 }}
      >
        <MaterialCommunityIcons name="folder-outline" size={20} color={tokens.colorTextMuted} />
        <Texto tamanio="sm" peso="semibold" style={{ flex: 1 }}>{t("entrenamiento.carpetaCantidad", { nombre, n: cantidad })}</Texto>
        <MaterialCommunityIcons name={abierta ? "chevron-up" : "chevron-down"} size={20} color={tokens.colorTextMuted} />
      </Pressable>
      {onOpciones ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("entrenamiento.accionesCarpeta", { nombre })}
          onPress={onOpciones}
          style={{ width: tokens.touchMin, minHeight: 52, alignItems: "center", justifyContent: "center" }}
        >
          <MaterialCommunityIcons name="dots-horizontal" size={20} color={tokens.colorTextMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Foto del ejercicio o marcador con la inicial del músculo primario (sin imagen mientras siga abierta PA-04). */
export function MiniaturaEjercicio({ info }: { info: InfoEjercicio }) {
  const { tokens } = useApariencia();
  const url = useUrlFoto(info.mediaPath);
  const estilo = { width: 44, height: 44, borderRadius: 22 };
  if (url.data) return <Image source={{ uri: url.data }} style={estilo} contentFit="cover" accessibilityIgnoresInvertColors />;
  return (
    <View style={[estilo, { backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }]}>
      <Texto peso="bold" tono="acento">{etiquetas.musculo[info.musculoPrimario].charAt(0)}</Texto>
    </View>
  );
}

/** Un ejercicio en el detalle: miniatura, nombre, objetivos en una línea y notas. */
function FilaEjercicioDeRutina({ e, unidad, enGrupo, primera }: { e: EjercicioEnRutina; unidad: UnidadPeso; enGrupo: boolean; primera: boolean }) {
  const { tokens } = useApariencia();
  const objetivos = resumenObjetivos(e, e.ejercicio.tipo, unidad);
  return (
    <View
      style={{
        flexDirection: "row",
        gap: tokens.space3,
        paddingVertical: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: tokens.colorBorder,
        borderLeftWidth: enGrupo ? 4 : 0,
        borderLeftColor: tokens.brandAccent,
      }}
      testID={`ejercicio-de-rutina-${e.id}`}
    >
      <MiniaturaEjercicio info={e.ejercicio} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto peso="semibold" tono={e.ejercicio.borrado ? "muted" : "normal"} style={e.ejercicio.borrado ? { textDecorationLine: "line-through" } : undefined}>
          {e.ejercicio.nombre}
        </Texto>
        {e.ejercicio.borrado ? <Etiqueta texto={t("rutinas.borradoDeBiblioteca")} tono="peligro" /> : null}
        {objetivos ? <Texto tamanio="sm">{objetivos}</Texto> : null}
        {e.notas ? <Texto tamanio="xs" tono="muted" style={{ fontStyle: "italic" }}>{e.notas}</Texto> : null}
      </View>
    </View>
  );
}

/** Lista del detalle: superseries y circuitos unidos con una barra de color y su etiqueta (D3). */
export function ListaEjerciciosRutina({ ejercicios, unidad }: { ejercicios: readonly EjercicioEnRutina[]; unidad: UnidadPeso }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ backgroundColor: tokens.colorSurface, borderColor: tokens.colorBorder, borderWidth: 1, borderRadius: tokens.radiusLg, overflow: "hidden" }}>
      {segmentosDeRutina(ejercicios).map((s, n) => {
        const enGrupo = s.tipo !== "suelto";
        return (
          <View key={s.indices.join("-")}>
            {enGrupo ? (
              <View style={{ paddingTop: tokens.space2, paddingHorizontal: tokens.space4, borderLeftWidth: 4, borderLeftColor: tokens.brandAccent, borderTopWidth: n === 0 ? 0 : 1, borderTopColor: tokens.colorBorder }}>
                <Texto tamanio="xs" peso="bold" tono="acento" mayusculas>{etiquetas.grupoRutina[s.tipo === "circuito" ? "circuito" : "superserie"]}</Texto>
              </View>
            ) : null}
            {s.indices.map((i, k) => {
              const e = ejercicios[i];
              return e ? <FilaEjercicioDeRutina key={e.id} e={e} unidad={unidad} enGrupo={enGrupo} primera={(n === 0 && k === 0) || (enGrupo && k === 0)} /> : null;
            })}
          </View>
        );
      })}
    </View>
  );
}

/** Opción de una hoja de acciones. */
export function OpcionMenu({ icono, texto, peligro, onPress, testID }: { icono: NombreIcono; texto: string; peligro?: boolean; onPress: () => void; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary,
        paddingHorizontal: tokens.space2,
        borderRadius: tokens.radiusMd,
        backgroundColor: pressed ? tokens.colorSurface2 : "transparent",
      })}
    >
      <MaterialCommunityIcons name={icono} size={22} color={peligro ? tokens.colorDanger : tokens.colorText} />
      <Texto tono={peligro ? "peligro" : "normal"} peso="medium">{texto}</Texto>
    </Pressable>
  );
}

/** Aviso breve que se va solo ("Copiada a Mis rutinas"). */
export function AvisoBreve({ texto, onFin }: { texto: string | null; onFin: () => void }) {
  const { tokens } = useApariencia();
  useEffect(() => {
    if (!texto) return;
    const id = setTimeout(onFin, 3000);
    return () => clearTimeout(id);
  }, [texto, onFin]);
  if (!texto) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={{
        position: "absolute",
        left: tokens.space4,
        right: tokens.space4,
        bottom: 120,
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space2,
        paddingVertical: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusMd,
        backgroundColor: tokens.colorText,
      }}
    >
      <MaterialCommunityIcons name="check" size={18} color={tokens.colorBg} />
      <Texto tamanio="sm" peso="semibold" style={{ color: tokens.colorBg }}>{texto}</Texto>
    </View>
  );
}

/** Diálogo con un campo de texto (nueva carpeta, renombrar). */
export function DialogoTexto({
  visible,
  titulo,
  etiqueta,
  ayuda,
  valorInicial,
  maximo,
  confirmar,
  cargando,
  error,
  onConfirmar,
  onCancelar,
}: {
  visible: boolean;
  titulo: string;
  etiqueta: string;
  ayuda: string;
  valorInicial: string;
  maximo: number;
  confirmar: string;
  cargando?: boolean;
  error?: string | null;
  onConfirmar: (valor: string) => void;
  onCancelar: () => void;
}) {
  const { tokens } = useApariencia();
  const [valor, setValor] = useState(valorInicial);
  // Al abrirse, el campo vuelve al valor inicial (ajuste durante el render, sin efecto).
  const [abierto, setAbierto] = useState(visible);
  if (visible !== abierto) {
    setAbierto(visible);
    if (visible) setValor(valorInicial);
  }
  const valido = valor.trim().length > 0 && valor.trim().length <= maximo;
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancelar}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: tokens.space6, backgroundColor: tokens.colorOverlay }}>
        <View
          accessibilityViewIsModal
          testID="dialogo-texto"
          style={{ width: "100%", maxWidth: 360, backgroundColor: tokens.colorSurface, borderRadius: tokens.radiusXl, padding: tokens.space5, gap: tokens.space3 }}
        >
          <Texto tamanio="lg" peso="bold" accessibilityRole="header">{titulo}</Texto>
          <CampoTexto etiqueta={etiqueta} value={valor} onChangeText={setValor} maxLength={maximo} autoFocus ayuda={ayuda} error={error ?? undefined} testID="campo-dialogo" />
          <Boton etiqueta={confirmar} disabled={!valido} cargando={cargando} onPress={() => onConfirmar(valor.trim())} testID="confirmar-dialogo" />
          <Boton etiqueta={t("rutinas.cancelar")} variante="fantasma" onPress={onCancelar} />
        </View>
      </View>
    </Modal>
  );
}
