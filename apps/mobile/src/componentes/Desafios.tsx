import { MaterialCommunityIcons } from "@expo/vector-icons";
import { aliasSchema, type DesafioDeLaApp, type FilaRanking, type Logro, type UnidadPeso } from "@app/shared";
import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Animated, Pressable, View } from "react-native";
import { t } from "@/i18n/t";
import { cifra, cuando, nombreDeLogro, objetivoDe, progresoContraMeta, resultado, textoDeError } from "@/lib/desafios";
import { useApariencia } from "@/tema/apariencia";
import { CampoTexto, Tarjeta } from "./Basicos";
import { Boton } from "./Boton";
import { Hoja } from "./Ejercicios";
import { Texto } from "./Texto";

/** Piezas de Desafíos y Logros (C-41, mockups 1 a 11 de la app). */

const NUMEROS = { fontVariant: ["tabular-nums" as const] };

export function Barra({ valor, maximo }: { valor: number; maximo: number }) {
  const { tokens } = useApariencia();
  const parte = maximo > 0 ? Math.min(1, Math.max(0, valor / maximo)) : 0;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t("desafios.progresoEtiqueta")}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(parte * 100) }}
      style={{ height: tokens.space2, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorSurface2, overflow: "hidden" }}
    >
      <View style={{ width: `${parte * 100}%`, height: "100%", borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccent }} />
    </View>
  );
}

/** "9 de 16 días · Puesto 4 de 38" y la barra. */
export function Avance({ d, unidad }: { d: DesafioDeLaApp; unidad: UnidadPeso }) {
  const { tokens } = useApariencia();
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: tokens.space2 }}>
        <Texto peso="bold" style={NUMEROS}>{progresoContraMeta(d, unidad)}</Texto>
        {d.posicion ? <Texto tamanio="sm" tono="muted">{t("desafios.puesto", { puesto: d.posicion, total: d.participantes })}</Texto> : null}
      </View>
      <Barra valor={d.progreso ?? 0} maximo={d.objetivo} />
    </>
  );
}

export function textoDelTerminado(d: DesafioDeLaApp, unidad: UnidadPeso): string {
  const logrado = resultado(d, d.progreso ?? 0, unidad);
  return d.posicion ? `${logrado} · ${t("desafios.puestoSolo", { puesto: d.posicion, total: d.participantes })}` : logrado;
}

const mayuscula = (s: string) => s.charAt(0).toLocaleUpperCase("es") + s.slice(1);

/** Mockup 1: en el que participa y termina antes; si no participa en ninguno, invita a verlo. */
export function TarjetaDesafioInicio({ d, hoy, unidad }: { d: DesafioDeLaApp; hoy: string; unidad: UnidadPeso }) {
  const { tokens } = useApariencia();
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/desafios/${d.id}`)} testID="tarjeta-desafio">
      <Tarjeta style={{ gap: tokens.space2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Texto tamanio="sm" tono="muted" peso="semibold" mayusculas>{t("desafios.inicioTitulo")}</Texto>
          <Texto tamanio="sm" peso="semibold" tono="acento">{t("desafios.ver")}</Texto>
        </View>
        <Texto peso="bold">{d.titulo}</Texto>
        {d.participa ? (
          <>
            <Avance d={d} unidad={unidad} />
            <Texto tamanio="sm" tono="muted">{mayuscula(cuando(d, hoy))}</Texto>
          </>
        ) : (
          <Texto tamanio="sm" tono="muted">{`${objetivoDe(d, unidad)} · ${cuando(d, hoy)}. ${t("desafios.inicioInvitacion")}`}</Texto>
        )}
      </Tarjeta>
    </Pressable>
  );
}

function Medalla({ ganado = true }: { ganado?: boolean }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        width: 40,
        height: 40,
        borderRadius: tokens.radiusFull,
        backgroundColor: ganado ? tokens.brandAccent : tokens.colorSurface2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <MaterialCommunityIcons name={ganado ? "trophy-outline" : "lock-outline"} size={20} color={ganado ? tokens.brandOnAccent : tokens.colorTextMuted} />
    </View>
  );
}

/** Logro nuevo, en Inicio (tocable) y en el resumen (con una entrada breve; D8 de C-17). */
export function TarjetaLogroNuevo({
  logros,
  onPress,
  frase,
  sinMovimiento = true,
  testID,
}: {
  logros: readonly Pick<Logro, "clave">[];
  onPress?: () => void;
  frase?: boolean;
  sinMovimiento?: boolean;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  const [entrada] = useState(() => new Animated.Value(sinMovimiento ? 1 : 0));
  useEffect(() => {
    if (sinMovimiento) {
      entrada.setValue(1);
      return;
    }
    Animated.spring(entrada, { toValue: 1, useNativeDriver: true, friction: 6, tension: 80 }).start();
  }, [entrada, sinMovimiento]);
  const estilo = sinMovimiento ? undefined : { opacity: entrada, transform: [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] };
  return (
    <Animated.View style={estilo}>
      <Pressable accessibilityRole={onPress ? "button" : undefined} accessible disabled={!onPress} onPress={onPress} testID={testID}>
        <Tarjeta style={{ flexDirection: "row", alignItems: "center", borderColor: tokens.brandAccent, backgroundColor: tokens.brandAccentSoft }}>
          <Medalla />
          <View style={{ flex: 1, gap: 2 }}>
            <Texto tamanio="xs" peso="bold" tono="acento" mayusculas>{t(logros.length > 1 ? "logros.nuevos" : "logros.nuevo")}</Texto>
            {logros.map((l) => (
              <View key={l.clave}>
                <Texto peso="bold">{nombreDeLogro(l)}</Texto>
                {frase ? <Texto tamanio="sm" tono="muted">{t(`logros.frases.${l.clave}`)}</Texto> : null}
              </View>
            ))}
          </View>
          {onPress ? <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.brandAccentText} /> : null}
        </Tarjeta>
      </Pressable>
    </Animated.View>
  );
}

export function FilaDeLogro({ logro, detalle, primera, children }: { logro: Logro; detalle?: string; primera?: boolean; children?: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View
      testID={`logro-${logro.clave}`}
      style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, padding: tokens.space4, borderTopWidth: primera ? 0 : 1, borderTopColor: tokens.colorBorder }}
    >
      <Medalla ganado={!!logro.obtenidoEn} />
      <View style={{ flex: 1, gap: tokens.space1 }}>
        <Texto peso="semibold">{nombreDeLogro(logro)}</Texto>
        {detalle ? <Texto tamanio="sm" tono="muted" style={NUMEROS}>{detalle}</Texto> : null}
        {children}
      </View>
    </View>
  );
}

/** Ranking por alias (mockups 6 a 8): la fila propia destacada y aparte si está después del 50. */
export function TablaRanking({ d, filas, unidad }: { d: DesafioDeLaApp; filas: readonly FilaRanking[]; unidad: UnidadPeso }) {
  const { tokens } = useApariencia();
  const aparte = filas.length > 50 ? filas[filas.length - 1]! : null;
  const primeras = aparte ? filas.slice(0, -1) : filas;
  const fila = (f: FilaRanking, i: number) => {
    const nombre = f.alias ?? t("desafios.oculto");
    return (
      <View
        key={`${f.posicion}-${i}`}
        testID={f.esPropia ? "ranking-propio" : undefined}
        accessible
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: tokens.space3,
          minHeight: tokens.touchMin,
          paddingHorizontal: tokens.space4,
          borderTopWidth: i === 0 ? 0 : 1,
          borderTopColor: tokens.colorBorder,
          backgroundColor: f.esPropia ? tokens.brandAccentSoft : "transparent",
        }}
      >
        <Texto peso="bold" style={[NUMEROS, { minWidth: 32 }]}>{String(f.posicion)}</Texto>
        <Texto peso={f.esPropia ? "bold" : "regular"} tono={f.alias || f.esPropia ? "normal" : "subtle"} style={{ flex: 1 }} numberOfLines={1}>
          {f.esPropia ? t("desafios.vos", { alias: nombre }) : nombre}
        </Texto>
        <Texto style={NUMEROS}>{d.tipo === "volumen_ejercicio" ? resultado(d, f.progreso, unidad) : cifra(d, f.progreso, unidad)}</Texto>
      </View>
    );
  };
  return (
    <View style={{ backgroundColor: tokens.colorSurface, borderColor: tokens.colorBorder, borderWidth: 1, borderRadius: tokens.radiusLg, overflow: "hidden" }}>
      {primeras.map(fila)}
      {aparte ? (
        <>
          <View style={{ padding: tokens.space2, alignItems: "center", borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
            <Texto tamanio="xs" tono="subtle">{t("desafios.hastaElPuesto")}</Texto>
          </View>
          {fila(aparte, primeras.length)}
        </>
      ) : null}
    </View>
  );
}

/**
 * Hoja para sumarse o cambiar el alias (mockups 4 y 5). Sin ranking no pide alias: solo avisa quién
 * ve el progreso.
 */
export function HojaParticipar({
  visible,
  onCerrar,
  conRanking,
  cambiando,
  aliasInicial,
  onConfirmar,
}: {
  visible: boolean;
  onCerrar: () => void;
  conRanking: boolean;
  cambiando: boolean;
  aliasInicial: string;
  onConfirmar: (alias: string | null) => Promise<void>;
}) {
  const [alias, setAlias] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const valor = alias ?? aliasInicial;
  const cerrar = () => {
    setAlias(null);
    setError(null);
    onCerrar();
  };
  const confirmar = async () => {
    let limpio: string | null = null;
    if (conRanking) {
      const revisado = aliasSchema.safeParse(valor);
      if (!revisado.success) {
        setError(t("desafios.aliasInvalido"));
        return;
      }
      limpio = revisado.data;
    }
    setEnviando(true);
    try {
      await onConfirmar(limpio);
      cerrar();
    } catch (e) {
      setError(textoDeError(e));
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Hoja visible={visible} onCerrar={cerrar} titulo={t(conRanking ? "desafios.aliasTitulo" : "desafios.sumarseTitulo")} testID="hoja-participar">
      <Texto tamanio="sm" tono="muted">{t(conRanking ? "desafios.aliasTexto" : "desafios.sumarseTexto")}</Texto>
      {conRanking ? (
        <CampoTexto
          etiqueta={t("desafios.alias")}
          value={valor}
          onChangeText={(v) => {
            setAlias(v);
            setError(null);
          }}
          error={error ?? undefined}
          ayuda={t("desafios.aliasAyuda")}
          maxLength={20}
          autoCorrect={false}
          testID="campo-alias"
        />
      ) : error ? (
        <Texto tamanio="sm" tono="peligro">{error}</Texto>
      ) : null}
      <Boton
        etiqueta={t(cambiando ? "desafios.guardarAlias" : "desafios.participar")}
        grande
        cargando={enviando}
        onPress={() => void confirmar()}
        testID="confirmar-alias"
      />
      <Boton etiqueta={t("desafios.cancelar")} variante="secundario" onPress={cerrar} />
    </Hoja>
  );
}

export function HojaSalir({ visible, onCerrar, onConfirmar }: { visible: boolean; onCerrar: () => void; onConfirmar: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const confirmar = async () => {
    try {
      await onConfirmar();
      onCerrar();
    } catch (e) {
      setError(textoDeError(e));
    }
  };
  return (
    <Hoja visible={visible} onCerrar={onCerrar} titulo={t("desafios.salirTitulo")} testID="hoja-salir">
      <Texto tamanio="sm" tono="muted">{t("desafios.salirTexto")}</Texto>
      {error ? <Texto tamanio="sm" tono="peligro">{error}</Texto> : null}
      <Boton etiqueta={t("desafios.salir")} variante="peligro" onPress={() => void confirmar()} testID="confirmar-salir" />
      <Boton etiqueta={t("desafios.cancelar")} variante="secundario" onPress={onCerrar} />
    </Hoja>
  );
}
