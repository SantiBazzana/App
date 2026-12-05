import { View, Pressable } from "react-native";
import { BotonIcono } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { celdasDelMes, mesesEntre, tituloDelMes, type Mes } from "@/lib/calendario";
import { useApariencia } from "@/tema/apariencia";

/** Calendario mensual de lunes a domingo con los días entrenados (C-18, D9). */

const DIAS = ["L", "M", "M", "J", "V", "S", "D"] as const;
const formatoDia = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export function nombreDelDia(fecha: string): string {
  const texto = formatoDia.format(new Date(`${fecha}T12:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function Calendario({
  mes,
  primerMes,
  ultimoMes,
  dias,
  hoy,
  seleccionado,
  onCambiarMes,
  onElegir,
}: {
  mes: Mes;
  primerMes: Mes;
  ultimoMes: Mes;
  /** Entrenamientos por fecha local `AAAA-MM-DD`. */
  dias: Readonly<Record<string, number>>;
  hoy: string;
  seleccionado: string | null;
  onCambiarMes: (delta: number) => void;
  onElegir: (fecha: string) => void;
}) {
  const { tokens } = useApariencia();
  const celdas = celdasDelMes(mes);
  // La última fila queda afuera si es entera del mes siguiente.
  const filas = celdas.slice(35).every((c) => !c.delMes) ? 5 : 6;
  return (
    <View style={{ gap: tokens.space2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <BotonIcono icono="chevron-left" etiqueta={t("progreso.mesAnterior")} disabled={mesesEntre(primerMes, mes) <= 0} onPress={() => onCambiarMes(-1)} testID="mes-anterior" />
        <Texto peso="bold" accessibilityRole="header" testID="titulo-mes">{tituloDelMes(mes)}</Texto>
        <BotonIcono icono="chevron-right" etiqueta={t("progreso.mesSiguiente")} disabled={mesesEntre(mes, ultimoMes) <= 0} onPress={() => onCambiarMes(1)} testID="mes-siguiente" />
      </View>
      <View style={{ flexDirection: "row" }}>
        {DIAS.map((d, i) => (
          <Texto key={i} tamanio="xs" tono="subtle" peso="semibold" centrado style={{ flex: 1 }}>
            {d}
          </Texto>
        ))}
      </View>
      {Array.from({ length: filas }, (_, fila) => (
        <View key={fila} style={{ flexDirection: "row" }}>
          {celdas.slice(fila * 7, fila * 7 + 7).map((c) => {
            const n = c.delMes ? (dias[c.fecha] ?? 0) : 0;
            const entrenado = n > 0;
            const elegido = c.fecha === seleccionado;
            const etiqueta = entrenado
              ? t(n === 1 ? "progreso.diaEntrenado" : "progreso.diaEntrenados", { dia: nombreDelDia(c.fecha), n })
              : nombreDelDia(c.fecha);
            return (
              <View key={c.fecha} style={{ flex: 1, alignItems: "center" }}>
                <Pressable
                  accessibilityRole={entrenado ? "button" : "text"}
                  accessibilityLabel={etiqueta}
                  accessibilityState={{ selected: elegido, disabled: !entrenado }}
                  disabled={!entrenado}
                  onPress={() => onElegir(c.fecha)}
                  testID={`dia-${c.fecha}`}
                  style={{
                    width: tokens.touchMin - 6,
                    height: tokens.touchMin - 6,
                    borderRadius: tokens.radiusFull,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: c.delMes ? 1 : 0.35,
                    backgroundColor: entrenado ? tokens.brandAccent : "transparent",
                    borderWidth: 2,
                    borderColor: elegido ? tokens.colorText : c.fecha === hoy ? tokens.colorTextMuted : "transparent",
                  }}
                >
                  <Texto tamanio="sm" peso={entrenado ? "bold" : "regular"} tono={entrenado ? "sobreAcento" : c.delMes ? "normal" : "subtle"}>
                    {String(c.dia)}
                  </Texto>
                  {n > 1 ? (
                    <View style={{ position: "absolute", bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: tokens.brandOnAccent }} />
                  ) : null}
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: "row", gap: tokens.space4, alignItems: "center", flexWrap: "wrap" }}>
        <View style={{ flexDirection: "row", gap: tokens.space1, alignItems: "center" }}>
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: tokens.brandAccent }} />
          <Texto tamanio="xs" tono="muted">{t("progreso.entrenaste")}</Texto>
        </View>
        <Texto tamanio="xs" tono="muted">• {t("progreso.dosOMas")}</Texto>
      </View>
    </View>
  );
}
