import { formatearDuracion } from "@app/shared";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { t } from "@/i18n/t";
import { DESCANSOS_RAPIDOS_S, leerDescansoEscrito, PASO_AJUSTE_S, restanteS, type EstadoDescanso } from "@/lib/descanso";
import { useApariencia } from "@/tema/apariencia";
import { CampoTexto } from "../Basicos";
import { Boton } from "../Boton";
import { Hoja } from "../Ejercicios";
import { Texto } from "../Texto";

/** Hora actual que se actualiza cada segundo, en un componente aislado para no redibujar la tabla (D6). */
function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return ahora;
}

/** Tiempo que falta; al llegar a cero vibra (en primer plano) y avisa. */
export function CuentaRegresiva({
  estado,
  onFin,
  tamanio = "2xl",
  tono,
}: {
  estado: EstadoDescanso;
  onFin: () => void;
  tamanio?: "2xl" | "xs";
  tono?: "sobreAcento";
}) {
  const ahora = useAhora();
  const falta = restanteS(estado, new Date(ahora));
  const avisado = useRef<string | null>(null);
  useEffect(() => {
    if (falta > 0 || avisado.current === estado.finEn) return;
    avisado.current = estado.finEn;
    // Vibra una sola vez: la de la pantalla de la sesión (la barra de las pestañas solo se limpia).
    if (tamanio === "2xl") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    onFin();
  }, [falta, estado.finEn, onFin, tamanio]);
  return (
    <Texto tamanio={tamanio} peso="bold" tono={tono} testID={tamanio === "xs" ? "cuenta-regresiva-barra" : "cuenta-regresiva"} accessibilityLiveRegion="polite">
      {formatearDuracion(falta)}
    </Texto>
  );
}

/** Cronómetro de la sesión, calculado desde la hora de inicio guardada (sobrevive a un cierre). */
export function Cronometro({ inicio, tamanio = "xl", tono }: { inicio: string; tamanio?: "xl" | "xs"; tono?: "sobreAcento" }) {
  const ahora = useAhora();
  const segundos = Math.max(0, (ahora - Date.parse(inicio)) / 1000);
  return (
    <Texto tamanio={tamanio} peso={tamanio === "xl" ? "bold" : "regular"} tono={tono} testID={tamanio === "xs" ? "cronometro-barra" : "cronometro"} accessibilityLabel={t("sesion.cronometro")}>
      {formatearDuracion(Math.floor(segundos))}
    </Texto>
  );
}

/** Barra del descanso en curso: cuenta regresiva, progreso, ±15 s y saltar. */
export function BarraDescanso({
  estado,
  titulo,
  onAjustar,
  onSaltar,
  onFin,
}: {
  estado: EstadoDescanso;
  titulo: string;
  onAjustar: (deltaS: number) => void;
  onSaltar: () => void;
  onFin: () => void;
}) {
  const { tokens } = useApariencia();
  return (
    <View
      testID="barra-descanso"
      style={{
        marginHorizontal: tokens.space3,
        marginBottom: tokens.space3,
        backgroundColor: tokens.colorSurface3,
        borderRadius: tokens.radiusLg,
        paddingVertical: tokens.space3,
        paddingHorizontal: tokens.space4,
        gap: tokens.space2,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2 }}>
        <Texto tamanio="xs" tono="muted" peso="semibold" mayusculas numberOfLines={1} style={{ flex: 1 }}>
          {titulo}
        </Texto>
        <CuentaRegresiva estado={estado} onFin={onFin} />
      </View>
      <Progreso estado={estado} />
      <View style={{ flexDirection: "row", gap: tokens.space2 }}>
        <BotonDescanso texto={t("sesion.descanso.menos")} accesible={t("sesion.descanso.menosAccesible")} onPress={() => onAjustar(-PASO_AJUSTE_S)} />
        <BotonDescanso texto={t("sesion.descanso.mas")} accesible={t("sesion.descanso.masAccesible")} onPress={() => onAjustar(PASO_AJUSTE_S)} />
        <BotonDescanso texto={t("sesion.descanso.saltar")} onPress={onSaltar} acento />
      </View>
    </View>
  );
}

function Progreso({ estado }: { estado: EstadoDescanso }) {
  const { tokens } = useApariencia();
  const ahora = useAhora();
  const fraccion = estado.duracionS > 0 ? restanteS(estado, new Date(ahora)) / estado.duracionS : 0;
  return (
    <View style={{ height: 6, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorSurface, overflow: "hidden" }}>
      <View style={{ width: `${Math.round(Math.min(1, fraccion) * 100)}%`, height: "100%", backgroundColor: tokens.brandAccent }} />
    </View>
  );
}

function BotonDescanso({ texto, accesible, onPress, acento }: { texto: string; accesible?: string; onPress: () => void; acento?: boolean }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accesible ?? texto}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 40,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radiusMd,
        backgroundColor: acento ? "transparent" : pressed ? tokens.colorSurface : tokens.colorSurface2,
      })}
    >
      <Texto tamanio="sm" peso="semibold" tono={acento ? "acento" : "normal"}>{texto}</Texto>
    </Pressable>
  );
}

/** Opción rápida de tiempo (grilla de tres). */
function ChipTiempo({ texto, elegido, onPress }: { texto: string; elegido: boolean; onPress: () => void }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={texto}
      accessibilityState={{ selected: elegido }}
      onPress={onPress}
      style={{
        flexBasis: "30%",
        flexGrow: 1,
        minHeight: tokens.touchMin,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: tokens.radiusMd,
        borderWidth: 1,
        borderColor: elegido ? tokens.brandAccent : tokens.colorBorderStrong,
        backgroundColor: elegido ? tokens.brandAccentSoft : tokens.colorSurface,
      }}
    >
      <Texto peso="semibold" tono={elegido ? "acento" : "normal"}>{texto}</Texto>
    </Pressable>
  );
}

/** Elegir un tiempo: rápidos o a medida. `conSinDescanso` agrega la opción "Sin descanso" (0). */
function ElegirTiempo({
  valor,
  onCambio,
  rapidos,
  conSinDescanso,
  etiquetaAMedida,
  error,
}: {
  valor: { segundos: number | null; texto: string };
  onCambio: (v: { segundos: number | null; texto: string }) => void;
  rapidos: readonly number[];
  conSinDescanso?: boolean;
  etiquetaAMedida: string;
  error?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <View style={{ gap: tokens.space3 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }} accessibilityRole="radiogroup">
        {conSinDescanso ? (
          <ChipTiempo texto={t("sesion.sinDescanso")} elegido={valor.segundos === 0 && !valor.texto} onPress={() => onCambio({ segundos: 0, texto: "" })} />
        ) : null}
        {rapidos.map((s) => (
          <ChipTiempo key={s} texto={formatearDuracion(s)} elegido={valor.segundos === s && !valor.texto} onPress={() => onCambio({ segundos: s, texto: "" })} />
        ))}
      </View>
      <CampoTexto
        etiqueta={etiquetaAMedida}
        value={valor.texto}
        onChangeText={(texto) => onCambio({ segundos: leerDescansoEscrito(texto), texto })}
        keyboardType="numbers-and-punctuation"
        placeholder="1:45"
        error={error}
        testID="descanso-a-medida"
      />
    </View>
  );
}

const VACIO = { segundos: null, texto: "" };

/** Botón de descanso del encabezado: elegir el tiempo y arrancarlo (D5). */
export function HojaElegirDescanso({ visible, onCerrar, onEmpezar }: { visible: boolean; onCerrar: () => void; onEmpezar: (segundos: number) => void }) {
  const { tokens } = useApariencia();
  const [valor, setValor] = useState<{ segundos: number | null; texto: string }>(VACIO);
  const [abierta, setAbierta] = useState(visible);
  if (visible !== abierta) {
    setAbierta(visible);
    if (visible) setValor(VACIO);
  }
  const invalido = valor.texto.trim() !== "" && valor.segundos == null;
  const listo = valor.segundos != null && valor.segundos > 0;
  return (
    <Hoja
      visible={visible}
      onCerrar={onCerrar}
      titulo={t("sesion.descanso.empezarTitulo")}
      testID="hoja-elegir-descanso"
      pie={
        <View style={{ flexDirection: "row", gap: tokens.space2 }}>
          <View style={{ flex: 1 }}>
            <Boton etiqueta={t("sesion.descanso.cancelar")} variante="secundario" onPress={onCerrar} />
          </View>
          <View style={{ flex: 1 }}>
            <Boton
              etiqueta={listo ? t("sesion.descanso.empezar", { tiempo: formatearDuracion(valor.segundos ?? 0) }) : t("sesion.descanso.empezarSinTiempo")}
              disabled={!listo}
              onPress={() => valor.segundos && onEmpezar(valor.segundos)}
              testID="empezar-descanso"
            />
          </View>
        </View>
      }
    >
      <ElegirTiempo
        valor={valor}
        onCambio={setValor}
        rapidos={DESCANSOS_RAPIDOS_S}
        etiquetaAMedida={t("sesion.descanso.aMedida")}
        error={invalido ? t("sesion.descanso.invalido") : undefined}
      />
    </Hoja>
  );
}

/** Descanso de un ejercicio, desde sus opciones: rápido, a medida o "Sin descanso" (D5). */
export function HojaDescansoEjercicio({
  visible,
  nombre,
  actual,
  onCerrar,
  onGuardar,
}: {
  visible: boolean;
  nombre: string;
  actual: number | null;
  onCerrar: () => void;
  onGuardar: (segundos: number | null) => void;
}) {
  const { tokens } = useApariencia();
  const inicial = () => {
    const s = actual ?? 0;
    return DESCANSOS_RAPIDOS_S.includes(s as (typeof DESCANSOS_RAPIDOS_S)[number]) || s === 0 ? { segundos: s, texto: "" } : { segundos: s, texto: formatearDuracion(s) };
  };
  const [valor, setValor] = useState<{ segundos: number | null; texto: string }>(inicial);
  const [abierta, setAbierta] = useState(visible);
  if (visible !== abierta) {
    setAbierta(visible);
    if (visible) setValor(inicial());
  }
  const invalido = valor.texto.trim() !== "" && valor.segundos == null;
  return (
    <Hoja
      visible={visible}
      onCerrar={onCerrar}
      titulo={t("sesion.descanso.ejercicioTitulo", { nombre })}
      testID="hoja-descanso-ejercicio"
      pie={
        <View style={{ flexDirection: "row", gap: tokens.space2 }}>
          <View style={{ flex: 1 }}>
            <Boton etiqueta={t("sesion.descanso.cancelar")} variante="secundario" onPress={onCerrar} />
          </View>
          <View style={{ flex: 1 }}>
            <Boton
              etiqueta={t("sesion.descanso.guardar")}
              disabled={valor.segundos == null}
              onPress={() => valor.segundos != null && onGuardar(valor.segundos === 0 ? null : valor.segundos)}
              testID="guardar-descanso"
            />
          </View>
        </View>
      }
    >
      <Texto tamanio="sm" tono="muted">{t("sesion.descanso.ejercicioAyuda")}</Texto>
      <ElegirTiempo
        valor={valor}
        onCambio={setValor}
        rapidos={DESCANSOS_RAPIDOS_S.slice(0, 5)}
        conSinDescanso
        etiquetaAMedida={t("sesion.descanso.aMedidaEjercicio")}
        error={invalido ? t("sesion.descanso.invalido") : undefined}
      />
    </Hoja>
  );
}
