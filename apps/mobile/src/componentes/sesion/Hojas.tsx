import { MaterialCommunityIcons } from "@expo/vector-icons";
import { formatearDuracion, TIPOS_SERIE, type TipoSerie } from "@app/shared";
import { useState, type ComponentProps } from "react";
import { Pressable, View } from "react-native";
import { t } from "@/i18n/t";
import type { CambiosSerie } from "@/offline/sesion-local";
import type { SerieLocal } from "@/offline/tipos";
import { useApariencia } from "@/tema/apariencia";
import { Boton } from "../Boton";
import { Hoja } from "../Ejercicios";
import { ListaReordenable } from "../ListaReordenable";
import { OpcionMenu } from "../Rutinas";
import { Texto } from "../Texto";

const VALORES_RPE = [5, 6, 7, 8, 9, 10] as const;
const VALORES_RIR = [0, 1, 2, 3, 4, 5] as const;

function Etiqueta({ children }: { children: string }) {
  return (
    <Texto tamanio="xs" tono="muted" peso="semibold" mayusculas>
      {children}
    </Texto>
  );
}

/** Segmentos iguales que ocupan todo el ancho (tipo de serie, RPE o RIR). */
function Segmentos<T extends string>({ opciones, elegido, onCambio, etiqueta }: { opciones: readonly { valor: T; texto: string }[]; elegido: T; onCambio: (v: T) => void; etiqueta: string }) {
  const { tokens } = useApariencia();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta} style={{ flexDirection: "row", padding: 3, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2 }}>
      {opciones.map((o) => {
        const activo = o.valor === elegido;
        return (
          <Pressable
            key={o.valor}
            accessibilityRole="radio"
            accessibilityLabel={o.texto}
            accessibilityState={{ selected: activo }}
            onPress={() => onCambio(o.valor)}
            style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: tokens.radiusMd - 2, backgroundColor: activo ? tokens.colorSurface : "transparent" }}
          >
            <Texto tamanio="xs" peso="semibold" tono={activo ? "normal" : "muted"} centrado numberOfLines={1}>{o.texto}</Texto>
          </Pressable>
        );
      })}
    </View>
  );
}

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/** Opciones de una serie (D8): tipo, RPE o RIR (excluyentes, RN-EN-06) y quitar. */
export function HojaSerie({
  serie,
  etiqueta,
  ejercicio,
  onCambiar,
  onQuitar,
  onCerrar,
}: {
  serie: SerieLocal | null;
  etiqueta: string;
  ejercicio: string;
  onCambiar: (cambios: CambiosSerie) => void;
  onQuitar: () => void;
  onCerrar: () => void;
}) {
  const { tokens } = useApariencia();
  const [modo, setModo] = useState<"rpe" | "rir">(serie?.rir != null ? "rir" : "rpe");
  const [abierta, setAbierta] = useState(serie?.id ?? null);
  if ((serie?.id ?? null) !== abierta) {
    setAbierta(serie?.id ?? null);
    setModo(serie?.rir != null ? "rir" : "rpe");
  }
  if (!serie) return <Hoja visible={false} onCerrar={onCerrar}>{null}</Hoja>;

  const valores = modo === "rpe" ? VALORES_RPE : VALORES_RIR;
  const actual = modo === "rpe" ? serie.rpe : serie.rir;
  const ayuda =
    serie.rpe != null
      ? t("sesion.serie.ayudaRpe", { valor: numero.format(serie.rpe), n: numero.format(10 - serie.rpe) })
      : serie.rir != null
        ? t("sesion.serie.ayudaRir", { valor: serie.rir, n: serie.rir })
        : t("sesion.serie.ayudaVacia");

  const elegir = (v: number) => {
    if (v === actual) onCambiar(modo === "rpe" ? { rpe: null } : { rir: null });
    else onCambiar(modo === "rpe" ? { rpe: v, rir: null } : { rir: v, rpe: null });
  };

  return (
    <Hoja visible onCerrar={onCerrar} titulo={t("sesion.serie.titulo", { n: etiqueta, ejercicio })} testID="hoja-serie">
      <Etiqueta>{t("sesion.serie.tipo")}</Etiqueta>
      <Segmentos<TipoSerie>
        etiqueta={t("sesion.serie.tipo")}
        opciones={TIPOS_SERIE.map((tipo) => ({ valor: tipo, texto: t(`sesion.serie.${tipo}`) }))}
        elegido={serie.tipoSerie}
        onCambio={(tipoSerie) => onCambiar({ tipoSerie })}
      />
      <View style={{ height: tokens.space2 }} />
      <Etiqueta>{t("sesion.serie.esfuerzo")}</Etiqueta>
      <Segmentos<"rpe" | "rir">
        etiqueta={t("sesion.serie.esfuerzo")}
        opciones={[
          { valor: "rpe", texto: t("sesion.serie.rpe") },
          { valor: "rir", texto: t("sesion.serie.rir") },
        ]}
        elegido={modo}
        onCambio={setModo}
      />
      <View style={{ flexDirection: "row", gap: 6 }} accessibilityRole="radiogroup">
        {valores.map((v) => {
          const activo = v === actual;
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityLabel={`${t(modo === "rpe" ? "sesion.serie.rpe" : "sesion.serie.rir")} ${v}`}
              accessibilityState={{ selected: activo }}
              onPress={() => elegir(v)}
              style={{ flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: tokens.radiusSm, backgroundColor: activo ? tokens.brandAccent : tokens.colorSurface2 }}
            >
              <Texto tamanio="sm" peso="semibold" tono={activo ? "sobreAcento" : "normal"}>{String(v)}</Texto>
            </Pressable>
          );
        })}
      </View>
      <Texto tamanio="xs" tono="muted" testID="ayuda-esfuerzo">{ayuda}</Texto>
      <View style={{ height: tokens.space2 }} />
      <OpcionMenu icono="trash-can-outline" texto={t("sesion.serie.quitar")} peligro onPress={onQuitar} testID="quitar-serie" />
    </Hoja>
  );
}

type NombreIcono = ComponentProps<typeof MaterialCommunityIcons>["name"];

function OpcionConValor({ icono, texto, valor, onPress, testID }: { icono: NombreIcono; texto: string; valor: string; onPress: () => void; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${texto}, ${valor}`}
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
      <MaterialCommunityIcons name={icono} size={22} color={tokens.colorText} />
      <Texto peso="medium" style={{ flex: 1 }}>{texto}</Texto>
      <Texto tono="muted">{valor}</Texto>
    </Pressable>
  );
}

/** Opciones de un ejercicio de la sesión (D8). */
export function HojaEjercicio({
  visible,
  nombre,
  descansoS,
  onNota,
  onDescanso,
  onReemplazar,
  onReordenar,
  onQuitar,
  onCerrar,
}: {
  visible: boolean;
  nombre: string;
  descansoS: number | null;
  onNota: () => void;
  onDescanso: () => void;
  onReemplazar: () => void;
  onReordenar: () => void;
  onQuitar: () => void;
  onCerrar: () => void;
}) {
  return (
    <Hoja visible={visible} onCerrar={onCerrar} titulo={nombre} testID="hoja-ejercicio">
      <OpcionMenu icono="note-text-outline" texto={t("sesion.ejercicio.nota")} onPress={onNota} testID="opcion-nota" />
      <OpcionConValor
        icono="timer-outline"
        texto={t("sesion.ejercicio.descanso")}
        valor={descansoS ? formatearDuracion(descansoS) : t("sesion.sinDescanso")}
        onPress={onDescanso}
        testID="opcion-descanso"
      />
      <OpcionMenu icono="swap-horizontal" texto={t("sesion.ejercicio.reemplazar")} onPress={onReemplazar} testID="opcion-reemplazar" />
      <OpcionMenu icono="sort" texto={t("sesion.ejercicio.reordenar")} onPress={onReordenar} testID="opcion-reordenar" />
      <OpcionMenu icono="trash-can-outline" texto={t("sesion.ejercicio.quitar")} peligro onPress={onQuitar} testID="opcion-quitar" />
    </Hoja>
  );
}

export interface ItemReordenar {
  id: string;
  nombre: string;
  detalle: string;
}

/** Lista compacta para reordenar los ejercicios de la sesión (D8), con el arrastre del editor de rutinas. */
export function HojaReordenar({
  visible,
  items,
  onMover,
  onListo,
}: {
  visible: boolean;
  items: readonly ItemReordenar[];
  onMover: (desde: number, hasta: number) => void;
  onListo: () => void;
}) {
  const { tokens } = useApariencia();
  return (
    <Hoja
      visible={visible}
      onCerrar={onListo}
      titulo={t("sesion.ejercicio.reordenar")}
      testID="hoja-reordenar"
      pie={<Boton etiqueta={t("sesion.ejercicio.listo")} onPress={onListo} testID="listo-reordenar" />}
    >
      <Texto tamanio="sm" tono="muted">{t("sesion.ejercicio.reordenarAyuda")}</Texto>
      <ListaReordenable
        items={items}
        clave={(i) => i.id}
        onMover={onMover}
        renderItem={(item, _i, empezarArrastre, arrastrando) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.nombre}
            onLongPress={empezarArrastre}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.space3,
              minHeight: tokens.touchPrimary,
              paddingHorizontal: tokens.space3,
              borderRadius: tokens.radiusLg,
              borderWidth: 1,
              borderColor: tokens.colorBorder,
              backgroundColor: arrastrando ? tokens.colorSurface3 : tokens.colorSurface2,
            }}
          >
            <MaterialCommunityIcons name="drag-horizontal-variant" size={22} color={tokens.colorTextMuted} />
            <View style={{ flex: 1 }}>
              <Texto peso="semibold" numberOfLines={1}>{item.nombre}</Texto>
              <Texto tamanio="xs" tono="muted">{item.detalle}</Texto>
            </View>
          </Pressable>
        )}
      />
    </Hoja>
  );
}
