import { MaterialCommunityIcons } from "@expo/vector-icons";
import { errorDeRango, etiquetas, MOMENTOS_COMIDA, rangoDeFiltro, type FechaISO, type FiltroFechas, type MomentoComida } from "@app/shared";
import { Image } from "expo-image";
import { Redirect, router } from "expo-router";
import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Hoja, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useConsentimientos } from "@/estado/consentimientos";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal } from "@/lib/diario";
import { enmascararFecha, fechaTipeadaAIso } from "@/lib/fecha";
import type { ComidaGaleria } from "@/lib/galeria-comidas";
import { textoRango } from "@/lib/historial-nutricion";
import { useApariencia } from "@/tema/apariencia";
import { OpcionTarjeta } from "./Piezas";

/** Piezas de la galería "Mis comidas" (C-30, mockup 1 a 4 y 13). */

export function AccesoMisComidas() {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("misComidas.acceso")}, ${t("misComidas.accesoDetalle")}`}
      onPress={() => router.push("/nutricion/mis-comidas")}
      testID="ir-mis-comidas"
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
        <MaterialCommunityIcons name="image-outline" size={20} color={tokens.brandAccentText} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto peso="semibold">{t("misComidas.acceso")}</Texto>
        <Texto tamanio="xs" tono="muted">{t("misComidas.accesoDetalle")}</Texto>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.colorTextSubtle} />
    </Pressable>
  );
}

/** La galería solo se ve con `registro_nutricional` vigente; sin él, vuelve a Nutrición a activarlo. */
export function ConNutricion({ children }: { children: ReactNode }) {
  const { tokens } = useApariencia();
  const { legal, vigente } = useConsentimientos();
  if (legal === "cargando") {
    return (
      <PantallaEjercicios>
        <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("misComidas.cargando")} />
      </PantallaEjercicios>
    );
  }
  if (!vigente("registro_nutricional")) return <Redirect href="/nutricion" />;
  return children;
}

/**
 * Foto de una comida. La clave de caché es la ruta y queda solo en memoria (dato sensible). Si la
 * imagen falla, se pide una URL nueva una vez; si vuelve a fallar, queda el ícono.
 */
export function FotoComida({
  uri,
  ruta,
  alto,
  etiqueta,
  onFalla,
}: {
  uri: string | null;
  ruta: string;
  alto: number;
  etiqueta: string;
  onFalla: (ruta: string) => void;
}) {
  const { tokens } = useApariencia();
  const [fallo, setFallo] = useState<{ uri: string; veces: number } | null>(null);
  const rota = !!fallo && (fallo.veces > 1 || fallo.uri === uri);
  return (
    <View style={{ height: alto, backgroundColor: tokens.colorSurface2, alignItems: "center", justifyContent: "center" }}>
      {uri && !rota ? (
        <Image
          source={{ uri, cacheKey: ruta }}
          cachePolicy="memory"
          contentFit="cover"
          style={{ width: "100%", height: "100%" }}
          accessibilityLabel={etiqueta}
          onError={() => {
            const veces = (fallo?.veces ?? 0) + 1;
            setFallo({ uri, veces });
            if (veces === 1) onFalla(ruta);
          }}
          testID={`foto-${ruta}`}
        />
      ) : (
        <MaterialCommunityIcons name="image-outline" size={24} color={tokens.colorTextSubtle} testID={`sin-imagen-${ruta}`} />
      )}
    </View>
  );
}

export function TarjetaComida({ comida, uri, onFalla }: { comida: ComidaGaleria; uri: string | null; onFalla: (ruta: string) => void }) {
  const { tokens } = useApariencia();
  const momento = etiquetas.momentoComida[comida.momento];
  const alimentos = comida.items.map((i) => i.nombre).join(", ");
  const { kcal } = comida.totales;
  const [p, c, g] = [comida.totales.proteinasG, comida.totales.carbohidratosG, comida.totales.grasasG].map((v) => formatoDecimal(Math.round(v))) as [string, string, string];
  const macros = [
    [tokens.macroProtein, t("misComidas.proteinas", { g: p })],
    [tokens.macroCarbs, t("misComidas.carbohidratos", { g: c })],
    [tokens.macroFat, t("misComidas.grasas", { g })],
  ] as const;
  const etiqueta = [
    t("misComidas.etiquetaTarjeta", {
      comida: comida.hora ? `${momento}, ${t("misComidas.conHora", { hora: comida.hora })}` : momento,
      alimentos,
      kcal: formatoKcal(kcal),
      p,
      c,
      g,
    }),
    comida.nota ? t("misComidas.conNota") : null,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={() => router.push({ pathname: "/nutricion/comida", params: { id: comida.id } })}
      testID={`comida-${comida.id}`}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 0,
        borderWidth: 1,
        borderColor: tokens.colorBorder,
        borderRadius: tokens.radiusLg,
        backgroundColor: tokens.colorSurface,
        overflow: "hidden",
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      {comida.foto ? (
        <FotoComida uri={uri} ruta={comida.foto.ruta} alto={120} etiqueta={t("misComidas.imagen", { comida: momento })} onFalla={onFalla} />
      ) : (
        <View style={{ height: 64, backgroundColor: tokens.colorSurface2, alignItems: "center", justifyContent: "center" }} testID={`sin-foto-${comida.id}`}>
          <MaterialCommunityIcons name="food-apple-outline" size={22} color={tokens.colorTextSubtle} />
        </View>
      )}
      <View style={{ flex: 1, padding: tokens.space3, gap: tokens.space1 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: tokens.space2 }}>
          <Texto peso="bold">{momento}</Texto>
          {comida.hora ? <Texto tamanio="xs" tono="muted">{comida.hora}</Texto> : null}
        </View>
        <Texto tamanio="xs" tono="muted" numberOfLines={2}>{alimentos}</Texto>
        <View style={{ marginTop: "auto", paddingTop: tokens.space1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space1 }}>
            <Texto tamanio="lg" peso="bold">{formatoKcal(kcal)}</Texto>
            <Texto tamanio="xs" tono="muted" peso="semibold">{t("nutricion.kcal")}</Texto>
          </View>
          {comida.nota ? <MaterialCommunityIcons name="note-text-outline" size={18} color={tokens.colorTextMuted} testID={`nota-${comida.id}`} /> : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", columnGap: tokens.space1 }}>
          {macros.map(([color, texto]) => (
            <View key={texto} style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
              <Texto tamanio="xs" tono="muted">{texto}</Texto>
            </View>
          ))}
        </View>
      </View>
    </Pressable>
  );
}

/** El mismo formato del historial; un solo día se muestra sin rango. */
function textoDeRango(desde: FechaISO, hasta: FechaISO): string {
  const rango = textoRango({ tipo: "semana", desde, hasta });
  return desde === hasta ? rango.split(" al ")[1]! : rango;
}

/** "Todas las fechas", "Últimos 7 días" o el rango elegido. */
export function textoFiltroFechas(filtro: FiltroFechas): string {
  if (filtro.tipo === "todas") return t("misComidas.todasLasFechas");
  if (filtro.tipo === "semana") return t("misComidas.ultimos7");
  if (filtro.tipo === "mes") return t("misComidas.ultimos30");
  return textoDeRango(filtro.desde, filtro.hasta);
}

export function Filtros({
  fechas,
  momento,
  onFechas,
  onMomento,
}: {
  fechas: FiltroFechas;
  momento: MomentoComida | null;
  onFechas: () => void;
  onMomento: (m: MomentoComida | null) => void;
}) {
  const { tokens } = useApariencia();
  const tira = useRef<ComponentRef<typeof ScrollView>>(null);
  const acotado = fechas.tipo !== "todas";
  const color = acotado ? tokens.brandAccentText : tokens.colorText;
  const valor = textoFiltroFechas(fechas);
  return (
    <View style={{ gap: tokens.space3, paddingHorizontal: tokens.space4, paddingBottom: tokens.space3 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("misComidas.filtroFechas", { valor })}
        onPress={onFechas}
        testID="filtro-fechas"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space2,
          minHeight: tokens.touchMin,
          paddingHorizontal: tokens.space4,
          borderWidth: 1,
          borderRadius: tokens.radiusMd,
          borderColor: acotado ? tokens.brandAccent : tokens.colorBorder,
          backgroundColor: acotado ? tokens.brandAccentSoft : tokens.colorSurface,
        }}
      >
        <MaterialCommunityIcons name="calendar-blank-outline" size={18} color={color} />
        <Texto tamanio="sm" peso="semibold" tono={acotado ? "acento" : "normal"} style={{ flex: 1 }}>{valor}</Texto>
        <MaterialCommunityIcons name="chevron-down" size={18} color={color} />
      </Pressable>
      <ScrollView
        ref={tira}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t("misComidas.filtroComida")}
        style={{ marginHorizontal: -tokens.space4, flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: tokens.space4, gap: tokens.space2 }}
      >
        {[null, ...MOMENTOS_COMIDA].map((m) => {
          const elegido = m === momento;
          return (
            <Pressable
              key={m ?? "todas"}
              accessibilityRole="button"
              accessibilityState={{ selected: elegido }}
              onPress={() => onMomento(m)}
              onLayout={(e) => {
                // El elegido queda siempre a la vista.
                if (elegido && m) tira.current?.scrollTo({ x: Math.max(e.nativeEvent.layout.x - tokens.space12, 0), animated: false });
              }}
              testID={`filtro-${m ?? "todas"}`}
              style={{
                minHeight: tokens.touchMin,
                justifyContent: "center",
                paddingHorizontal: tokens.space4,
                borderRadius: tokens.radiusFull,
                borderWidth: 1,
                borderColor: elegido ? tokens.brandAccent : tokens.colorBorder,
                backgroundColor: elegido ? tokens.brandAccentSoft : tokens.colorSurface,
              }}
            >
              <Texto tamanio="sm" peso="semibold" tono={elegido ? "acento" : "normal"}>{m ? etiquetas.momentoComida[m] : t("misComidas.todas")}</Texto>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const tipeada = (iso: FechaISO) => iso.split("-").reverse().join("/");

/** Hoja "Fechas" (mockup 4). Se monta al abrirla: arranca con el filtro vigente. */
export function HojaFechas({
  filtro,
  hoy,
  onAplicar,
  onCerrar,
}: {
  filtro: FiltroFechas;
  hoy: FechaISO;
  onAplicar: (f: FiltroFechas) => void;
  onCerrar: () => void;
}) {
  const { tokens } = useApariencia();
  const [tipo, setTipo] = useState(filtro.tipo);
  const [desde, setDesde] = useState(filtro.tipo === "rango" ? tipeada(filtro.desde) : "");
  const [hasta, setHasta] = useState(filtro.tipo === "rango" ? tipeada(filtro.hasta) : "");

  const desdeIso = fechaTipeadaAIso(desde);
  const hastaIso = fechaTipeadaAIso(hasta);
  const error = tipo === "rango" ? errorDeRango(desdeIso, hastaIso, hoy) : null;
  const completas = desde.length === 10 && hasta.length === 10;
  const mensaje =
    error && completas
      ? t(error === "futura" ? "misComidas.fechaFutura" : error === "al_reves" ? "misComidas.fechaAlReves" : "misComidas.fechaInvalida")
      : undefined;

  const aplicar = () => {
    if (tipo !== "rango") onAplicar({ tipo });
    else if (!error) onAplicar({ tipo, desde: desdeIso!, hasta: hastaIso! });
  };

  const rapida = (valor: "todas" | "semana" | "mes", titulo: string) => {
    const rango = rangoDeFiltro({ tipo: valor }, hoy);
    return (
      <OpcionTarjeta
        titulo={titulo}
        detalle={rango ? textoDeRango(rango.desde, rango.hasta) : undefined}
        elegida={tipo === valor}
        onPress={() => setTipo(valor)}
        testID={`fechas-${valor}`}
      />
    );
  };

  const campo = (etiqueta: string, valor: string, cambiar: (v: string) => void, testID: string) => (
    <View style={{ flex: 1, minWidth: 0 }}>
      <CampoTexto
        etiqueta={etiqueta}
        value={valor}
        onChangeText={(v) => cambiar(enmascararFecha(v))}
        placeholder={t("misComidas.formatoFecha")}
        keyboardType="number-pad"
        testID={testID}
      />
    </View>
  );

  return (
    <Hoja
      visible
      onCerrar={onCerrar}
      titulo={t("misComidas.fechas")}
      testID="hoja-fechas"
      pie={<Boton etiqueta={t("misComidas.verComidas")} grande disabled={!!error} onPress={aplicar} testID="ver-comidas" />}
    >
      {rapida("todas", t("misComidas.todasLasFechas"))}
      {rapida("semana", t("misComidas.ultimos7"))}
      {rapida("mes", t("misComidas.ultimos30"))}
      <OpcionTarjeta titulo={t("misComidas.elegirFechas")} elegida={tipo === "rango"} onPress={() => setTipo("rango")} testID="fechas-rango" />
      {tipo === "rango" ? (
        <View style={{ gap: tokens.space2 }}>
          <View style={{ flexDirection: "row", gap: tokens.space3 }}>
            {campo(t("misComidas.desde"), desde, setDesde, "fecha-desde")}
            {campo(t("misComidas.hasta"), hasta, setHasta, "fecha-hasta")}
          </View>
          {mensaje ? <Texto tamanio="xs" tono="peligro" accessibilityRole="alert">{mensaje}</Texto> : null}
        </View>
      ) : null}
    </Hoja>
  );
}
