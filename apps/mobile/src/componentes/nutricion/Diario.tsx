import { MaterialCommunityIcons } from "@expo/vector-icons";
import { etiquetas, marcaDeDieta, type FechaISO, type MomentoComida, type Progreso, type ValoresItem } from "@app/shared";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BotonIcono } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import type { ResumenDelDia } from "@/estado/diario";
import { useMisAlimentos, useMisRecetas } from "@/estado/propios";
import { t } from "@/i18n/t";
import { formatoKcal, textoCantidad, VASO_ML, type AguaDelDia, type ItemDiario } from "@/lib/diario";
import { fechaDeIso, fechaLarga, sumarDias } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";
import { Enlace, Pastilla, useTextoGrande } from "./Piezas";

/** Piezas del diario de comidas en la pestaña Nutrición (C-23, mockup 1 a 4). */

/** Selector de día: hacia atrás sin límite, hacia adelante hasta hoy (D7). */
export function SelectorDia({ fecha, hoy, onCambio }: { fecha: FechaISO; hoy: FechaISO; onCambio: (f: FechaISO) => void }) {
  const { tokens } = useApariencia();
  const esHoy = fecha >= hoy;
  const esAyer = fecha === sumarDias(hoy, -1);
  const larga = fechaLarga(fechaDeIso(fecha));
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2 }}>
      <BotonIcono icono="chevron-left" etiqueta={t("diario.diaAnterior")} onPress={() => onCambio(sumarDias(fecha, -1))} testID="dia-anterior" />
      <View style={{ flex: 1, alignItems: "center" }} accessibilityLiveRegion="polite">
        <Texto tamanio="lg" peso="bold" centrado testID="dia-elegido">
          {esHoy ? t("diario.hoy") : esAyer ? t("diario.ayer") : larga}
        </Texto>
        {esHoy || esAyer ? <Texto tamanio="xs" tono="muted" centrado>{larga}</Texto> : null}
      </View>
      <BotonIcono icono="chevron-right" etiqueta={t("diario.diaSiguiente")} onPress={() => onCambio(sumarDias(fecha, 1))} disabled={esHoy} testID="dia-siguiente" />
    </View>
  );
}

function Barra({ porcentaje, color, alto }: { porcentaje: number | null; color: string; alto: number }) {
  const { tokens } = useApariencia();
  const ancho = Math.max(0, Math.min(100, porcentaje ?? 0));
  return (
    <View style={{ height: alto, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorSurface3, overflow: "hidden" }}>
      <View style={{ width: `${ancho}%`, height: "100%", borderRadius: tokens.radiusFull, backgroundColor: color }} />
    </View>
  );
}

function Macro({ etiqueta, progreso, color }: { etiqueta: string; progreso: Progreso; color: string }) {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  const consumido = formatoKcal(progreso.consumido);
  const meta = progreso.meta === null ? null : formatoKcal(progreso.meta);
  return (
    <View
      accessible
      accessibilityLabel={`${etiqueta}: ${consumido}${meta === null ? t("diario.gramos") : t("diario.gramosDeMeta", { meta })}`}
      style={{ flex: grande ? undefined : 1, minWidth: 0, gap: tokens.space1, padding: tokens.space2, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2 }}
    >
      <Texto tamanio="xs" tono="muted" numberOfLines={grande ? undefined : 1}>{etiqueta}</Texto>
      <Texto tamanio="lg" peso="bold">
        {consumido}
        <Texto tamanio="xs" tono="muted" peso="semibold">{meta === null ? t("diario.gramos") : t("diario.gramosDeMeta", { meta })}</Texto>
      </Texto>
      <Barra porcentaje={progreso.porcentaje} color={color} alto={4} />
    </View>
  );
}

function Macros({ resumen }: { resumen: ResumenDelDia }) {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  return (
    <View style={{ flexDirection: grande ? "column" : "row", gap: tokens.space2 }}>
      <Macro etiqueta={t("metas.proteinas")} progreso={resumen.progreso.proteinasG} color={tokens.macroProtein} />
      <Macro etiqueta={t("metas.carbohidratos")} progreso={resumen.progreso.carbohidratosG} color={tokens.macroCarbs} />
      <Macro etiqueta={t("metas.grasas")} progreso={resumen.progreso.grasasG} color={tokens.macroFat} />
    </View>
  );
}

/** "Te quedan" o "Te pasaste" contra la meta del día (D4); sin metas, lo comido y configurar. */
export function ResumenDelDiaTarjeta({ resumen }: { resumen: ResumenDelDia }) {
  const { tokens } = useApariencia();
  const { meta, progreso } = resumen;
  const kcal = progreso.kcal;

  if (!meta || kcal.restante === null) {
    return (
      <Tarjeta testID="resumen-del-dia">
        <Texto tamanio="lg" peso="bold" accessibilityRole="header">{t("nutricion.vacioTitulo")}</Texto>
        <Texto tamanio="sm" tono="muted">{t("nutricion.vacioTexto")}</Texto>
        <Boton etiqueta={t("nutricion.configurar")} onPress={() => router.push("/nutricion/objetivos")} testID="configurar-objetivos" />
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space2 }}>
          <Texto tamanio="sm" tono="muted">{t("diario.comiste")}</Texto>
          <Texto tamanio="xl" peso="bold" testID="kcal-consumidas">{formatoKcal(kcal.consumido)}</Texto>
          <Texto tamanio="sm" tono="muted">{t("nutricion.kcal")}</Texto>
        </View>
        <Macros resumen={resumen} />
      </Tarjeta>
    );
  }

  const pasado = kcal.restante < 0;
  const restante = Math.round(Math.abs(kcal.restante));
  return (
    <Tarjeta testID="metas-de-hoy">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2, flexWrap: "wrap" }}>
        <Texto tamanio="xs" tono="subtle" peso="semibold" mayusculas accessibilityRole="header">
          {pasado ? t("diario.tePasaste") : t("diario.teQuedan")}
        </Texto>
        {resumen.metasDistintas ? (
          <Pastilla texto={resumen.huboEntreno ? t("nutricion.diaEntreno") : t("nutricion.diaDescanso")} acento={resumen.huboEntreno} />
        ) : null}
      </View>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: tokens.space2, flexWrap: "wrap" }}>
        <Texto tamanio="3xl" peso="bold" style={pasado ? { color: tokens.colorWarning } : undefined} testID="kcal-restantes">
          {pasado ? `+${formatoKcal(restante)}` : formatoKcal(restante)}
        </Texto>
        <Texto tamanio="sm" tono="muted" testID="kcal-de-hoy">
          {t("diario.deMeta", { meta: formatoKcal(meta.kcal), consumido: formatoKcal(kcal.consumido) })}
        </Texto>
      </View>
      <Barra porcentaje={kcal.porcentaje} color={pasado ? tokens.colorWarning : tokens.brandAccent} alto={8} />
      <Macros resumen={resumen} />
      <Enlace texto={t("nutricion.editarMetas")} onPress={() => router.push("/nutricion/metas")} testID="editar-metas" />
    </Tarjeta>
  );
}

function FilaItem({ item, onPress }: { item: ItemDiario; onPress: () => void }) {
  const { tokens } = useApariencia();
  const marca = marcaDeDieta({ ...item, gramosDieta: item.gramosDieta ?? null });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.nombre}, ${textoCantidad(item)}, ${formatoKcal(item.kcal)} ${t("nutricion.kcal")}`}
      accessibilityHint={t("diario.editarItem", { nombre: item.nombre })}
      onPress={onPress}
      testID={`item-${item.id}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary,
        paddingVertical: tokens.space2,
        paddingHorizontal: tokens.space4,
        borderTopWidth: 1,
        borderTopColor: tokens.colorBorder,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto tamanio="sm" peso="semibold" numberOfLines={1}>{item.nombre}</Texto>
        <Texto tamanio="xs" tono="muted">{textoCantidad(item)}</Texto>
        {marca ? (
          <Texto tamanio="xs" peso="semibold" tono="acento" style={marca === "dieta" ? undefined : { color: tokens.colorWarning }}>
            {t(marca === "dieta" ? "diario.marcaDieta" : "diario.marcaDietaConCambios")}
          </Texto>
        ) : null}
      </View>
      <Texto tamanio="sm" peso="bold">{formatoKcal(item.kcal)}</Texto>
    </Pressable>
  );
}

/** Un momento del día con sus ítems, el subtotal y "Agregar" (D5). */
export function MomentoDelDia({
  momento,
  items,
  subtotal,
  onAgregar,
  onItem,
  onMas,
  agregarDeshabilitado,
}: {
  momento: MomentoComida;
  items: readonly ItemDiario[];
  subtotal: ValoresItem;
  onAgregar: () => void;
  onItem: (item: ItemDiario) => void;
  /** "⋯" con copiar y guardar como comida (C-53); solo en momentos con ítems. */
  onMas?: () => void;
  agregarDeshabilitado: boolean;
}) {
  const { tokens } = useApariencia();
  const nombre = etiquetas.momentoComida[momento];
  return (
    <View
      testID={`momento-${momento}`}
      style={{ backgroundColor: tokens.colorSurface, borderWidth: 1, borderColor: tokens.colorBorder, borderRadius: tokens.radiusLg, overflow: "hidden" }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2, paddingHorizontal: tokens.space4, paddingTop: tokens.space3, paddingBottom: items.length ? tokens.space3 : 0 }}>
        <Texto peso="bold" accessibilityRole="header">{nombre}</Texto>
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1 }}>
          <Texto tamanio="sm" tono="muted" testID={`subtotal-${momento}`}>
            {items.length ? t("diario.kcalMomento", { kcal: formatoKcal(subtotal.kcal) }) : t("diario.vacio")}
          </Texto>
          {items.length && onMas ? (
            <View style={{ marginVertical: -tokens.space2, marginRight: -tokens.space2 }}>
              <BotonIcono icono="dots-horizontal" etiqueta={t("copiar.masAcciones", { momento: nombre })} onPress={onMas} testID={`mas-${momento}`} />
            </View>
          ) : null}
        </View>
      </View>
      {items.map((i) => (
        <FilaItem key={i.id} item={i} onPress={() => onItem(i)} />
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("diario.agregarEn", { momento: nombre })}
        accessibilityState={{ disabled: agregarDeshabilitado }}
        disabled={agregarDeshabilitado}
        onPress={onAgregar}
        testID={`agregar-${momento}`}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space2,
          minHeight: tokens.touchMin,
          paddingHorizontal: tokens.space4,
          borderTopWidth: items.length ? 1 : 0,
          borderTopColor: tokens.colorBorder,
          opacity: agregarDeshabilitado ? 0.45 : 1,
        }}
      >
        <MaterialCommunityIcons name="plus" size={18} color={tokens.brandAccentText} />
        <Texto tamanio="sm" peso="semibold" tono="acento">{t("diario.agregar")}</Texto>
      </Pressable>
    </View>
  );
}

const vasos = (ml: number) => {
  const n = Math.round(ml / VASO_ML);
  return n === 1 ? t("diario.vaso") : t("diario.vasos", { n });
};

/** Agua: "+" suma un vaso de 250 ml, "−" quita la última toma del día (D6). */
export function AguaTarjeta({
  agua,
  metaMl,
  onSumar,
  onQuitar,
  deshabilitado,
}: {
  agua: AguaDelDia;
  metaMl: number | null;
  onSumar: () => void;
  onQuitar: () => void;
  deshabilitado: boolean;
}) {
  const { tokens } = useApariencia();
  const total = formatoKcal(agua.totalMl);
  const detalle =
    metaMl !== null && metaMl > 0
      ? t("diario.aguaDeMeta", { meta: formatoKcal(metaMl), vasos: vasos(agua.totalMl) })
      : t("diario.aguaVasos", { vasos: vasos(agua.totalMl) });
  const marcas = metaMl !== null && metaMl > 0 ? Math.min(12, Math.ceil(metaMl / VASO_ML)) : 0;
  const llenos = Math.round(agua.totalMl / VASO_ML);
  return (
    <Tarjeta testID="agua">
      <Texto tamanio="xs" tono="subtle" peso="semibold" mayusculas accessibilityRole="header">{t("diario.agua")}</Texto>
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
        <BotonIcono icono="minus" etiqueta={t("diario.quitarVaso")} onPress={onQuitar} disabled={deshabilitado || agua.ultimaId === null} testID="quitar-vaso" />
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Texto peso="bold" testID="agua-total">{t("diario.aguaMl", { ml: total })}</Texto>
          <Texto tamanio="xs" tono="muted">{detalle}</Texto>
        </View>
        <BotonIcono icono="plus" etiqueta={t("diario.sumarVaso")} onPress={onSumar} disabled={deshabilitado} acento testID="sumar-vaso" />
      </View>
      {marcas > 0 ? (
        <View style={{ flexDirection: "row", gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {Array.from({ length: marcas }, (_, i) => (
            <View
              key={i}
              style={{ width: 14, height: 20, borderRadius: 4, borderWidth: 1.5, borderColor: tokens.colorInfo, backgroundColor: i < llenos ? tokens.colorInfo : "transparent" }}
            />
          ))}
        </View>
      ) : null}
    </Tarjeta>
  );
}

/** Aviso flotante después de borrar, con "Deshacer" durante 5 segundos (D5, mockup 4). */
export function AvisoDeshacer({ nombre, onDeshacer }: { nombre: string; onDeshacer: () => void }) {
  const { tokens } = useApariencia();
  return (
    <View
      accessibilityRole="alert"
      testID="aviso-deshacer"
      style={{
        position: "absolute",
        left: tokens.space4,
        right: tokens.space4,
        bottom: tokens.space3,
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        paddingVertical: tokens.space2,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusMd,
        backgroundColor: tokens.colorText,
      }}
    >
      <Texto tamanio="sm" style={{ flex: 1, color: tokens.colorBg }}>{t("diario.borraste", { nombre })}</Texto>
      <Pressable accessibilityRole="button" onPress={onDeshacer} testID="deshacer" style={{ minHeight: tokens.touchMin, justifyContent: "center" }}>
        <Texto tamanio="sm" peso="bold" style={{ color: tokens.brandAccent }}>{t("diario.deshacer")}</Texto>
      </Pressable>
    </View>
  );
}

/** Entrada a "Mis alimentos y recetas", al final del diario (C-24, D5, mockup 1). */
export function AccesoMisAlimentos() {
  const { tokens } = useApariencia();
  const alimentos = useMisAlimentos();
  const recetas = useMisRecetas();
  const nRecetas = recetas.data?.length ?? 0;
  const nAlimentos = alimentos.data?.length ?? 0;
  const detalle =
    nRecetas + nAlimentos === 0
      ? t("propios.accesoVacio")
      : t("propios.accesoDetalle", {
          recetas: nRecetas === 1 ? t("propios.unaReceta") : t("propios.nRecetas", { n: nRecetas }),
          alimentos: nAlimentos === 1 ? t("propios.unAlimento") : t("propios.nAlimentos", { n: nAlimentos }),
        });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("propios.acceso")}, ${detalle}`}
      onPress={() => router.push("/nutricion/mis-alimentos")}
      testID="mis-alimentos"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary,
        padding: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderWidth: 1,
        borderColor: tokens.colorBorder,
        borderRadius: tokens.radiusLg,
        backgroundColor: tokens.colorSurface,
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: tokens.brandAccentSoft }}>
        <MaterialCommunityIcons name="book-open-variant" size={20} color={tokens.brandAccentText} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto peso="semibold">{t("propios.acceso")}</Texto>
        <Texto tamanio="xs" tono="muted" testID="mis-alimentos-detalle">{detalle}</Texto>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.colorTextSubtle} />
    </Pressable>
  );
}
