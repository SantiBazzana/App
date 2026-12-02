import {
  camposConError,
  CAMPOS_POR_TIPO_EJERCICIO,
  ejercicioDeRutinaSchema,
  etiquetas,
  formatearDuracion,
  mostrarPeso,
  pesoIngresadoAKg,
  type UnidadPeso,
} from "@app/shared";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { t } from "@/i18n/t";
import type { ObjetivosBorrador } from "@/estado/rutinas";
import type { InfoEjercicio } from "@/lib/rutinas";
import { useApariencia } from "@/tema/apariencia";
import { CampoTexto, SelectorSegmentado } from "./Basicos";
import { Boton } from "./Boton";
import { Hoja } from "./Ejercicios";
import { Texto } from "./Texto";

const PASO_TIEMPO_S = 15;

/** Selector con − y +; vacío muestra "—" y el primer + pone el mínimo. */
function Paso({
  etiqueta,
  valor,
  paso,
  min,
  max,
  formato = String,
  onCambio,
  testID,
}: {
  etiqueta: string;
  valor: number | null;
  paso: number;
  min: number;
  max: number;
  formato?: (v: number) => string;
  onCambio: (v: number | null) => void;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  const boton = (signo: "−" | "+", accion: () => void, deshabilitado: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(signo === "+" ? "objetivos.mas" : "objetivos.menos", { campo: etiqueta.toLowerCase() })}
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={accion}
      testID={testID ? `${testID}-${signo === "+" ? "mas" : "menos"}` : undefined}
      style={{ width: tokens.touchMin, height: tokens.touchMin, alignItems: "center", justifyContent: "center", opacity: deshabilitado ? 0.4 : 1 }}
    >
      <Texto tamanio="lg" peso="bold" tono="acento">{signo}</Texto>
    </Pressable>
  );
  return (
    <View style={{ flex: 1, gap: tokens.space1 }}>
      <Texto tamanio="sm" peso="medium">{etiqueta}</Texto>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: tokens.touchMin,
          borderRadius: tokens.radiusMd,
          borderWidth: 1,
          borderColor: tokens.colorBorderStrong,
          backgroundColor: tokens.colorSurface,
        }}
      >
        {boton("−", () => onCambio(valor == null || valor - paso < min ? null : valor - paso), valor == null)}
        <Texto peso="bold" accessibilityLabel={etiqueta} testID={testID}>{valor == null ? t("objetivos.vacio") : formato(valor)}</Texto>
        {boton("+", () => onCambio(valor == null ? min : Math.min(max, valor + paso)), valor != null && valor >= max)}
      </View>
    </View>
  );
}

const aTexto = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
const aNumero = (texto: string): number | null => {
  const limpio = texto.trim().replace(",", ".");
  return limpio === "" ? null : Number(limpio);
};

interface Estado {
  series: number | null;
  peso: string;
  modoReps: "fijas" | "rango";
  reps: string;
  repsMin: string;
  repsMax: string;
  duracion: number | null;
  distancia: string;
  descanso: number | null;
  notas: string;
}

function estadoInicial(o: ObjetivosBorrador, unidad: UnidadPeso): Estado {
  return {
    series: o.seriesObjetivo ?? null,
    peso: o.pesoObjetivoKg == null ? "" : aTexto(mostrarPeso(o.pesoObjetivoKg, unidad)),
    modoReps: o.repsMin != null || o.repsMax != null ? "rango" : "fijas",
    reps: aTexto(o.repsObjetivo),
    repsMin: aTexto(o.repsMin),
    repsMax: aTexto(o.repsMax),
    duracion: o.duracionObjetivoS ?? null,
    distancia: aTexto(o.distanciaObjetivoM),
    descanso: o.descansoS ?? null,
    notas: o.notas ?? "",
  };
}

/** Objetivos de un ejercicio de la rutina según su tipo (D5). El peso se edita en la unidad del socio. */
export function HojaObjetivos({
  visible,
  info,
  objetivos,
  unidad,
  onListo,
  onCerrar,
}: {
  visible: boolean;
  info: InfoEjercicio | null;
  objetivos: ObjetivosBorrador;
  unidad: UnidadPeso;
  onListo: (o: ObjetivosBorrador) => void;
  onCerrar: () => void;
}) {
  const { tokens } = useApariencia();
  const [e, setE] = useState<Estado>(() => estadoInicial(objetivos, unidad));
  // Al abrirse, arranca de los objetivos guardados (ajuste durante el render, sin efecto).
  const [abierta, setAbierta] = useState(visible);
  if (visible !== abierta) {
    setAbierta(visible);
    if (visible) setE(estadoInicial(objetivos, unidad));
  }
  const cambiar = (c: Partial<Estado>) => setE((x) => ({ ...x, ...c }));

  const tipo = info?.tipo ?? "peso_reps";
  const campos: readonly string[] = CAMPOS_POR_TIPO_EJERCICIO[tipo];
  const textoPesoOriginal = objetivos.pesoObjetivoKg == null ? "" : aTexto(mostrarPeso(objetivos.pesoObjetivoKg, unidad));

  const resultado = useMemo(() => {
    const peso = aNumero(e.peso);
    const candidato: ObjetivosBorrador = {
      seriesObjetivo: e.series,
      // Si no tocó el peso, se conserva el valor guardado en kg (sin el redondeo de la presentación).
      pesoObjetivoKg: campos.includes("pesoKg")
        ? e.peso === textoPesoOriginal
          ? (objetivos.pesoObjetivoKg ?? null)
          : peso == null
            ? null
            : pesoIngresadoAKg(peso, unidad)
        : null,
      repsObjetivo: campos.includes("reps") && e.modoReps === "fijas" ? aNumero(e.reps) : null,
      repsMin: campos.includes("reps") && e.modoReps === "rango" ? aNumero(e.repsMin) : null,
      repsMax: campos.includes("reps") && e.modoReps === "rango" ? aNumero(e.repsMax) : null,
      duracionObjetivoS: campos.includes("duracionS") ? e.duracion : null,
      distanciaObjetivoM: campos.includes("distanciaM") ? aNumero(e.distancia) : null,
      descansoS: e.descanso,
      notas: e.notas,
    };
    const r = ejercicioDeRutinaSchema.safeParse({ ...candidato, ejercicioId: info?.id ?? "" });
    const errores = camposConError(r).filter((c) => c !== "ejercicioId");
    const mensaje = r.success ? null : (r.error.issues.find((i) => i.code === "custom")?.message ?? null);
    return { candidato, errores, mensaje };
  }, [e, campos, textoPesoOriginal, objetivos.pesoObjetivoKg, unidad, info?.id]);

  const conError = (campo: string) => (resultado.errores.includes(campo) ? " " : undefined);
  const etiquetaPeso =
    tipo === "peso_corporal_lastre" ? "objetivos.lastre" : tipo === "peso_corporal_asistido" ? "objetivos.asistencia" : "objetivos.peso";

  return (
    <Hoja
      visible={visible}
      onCerrar={onCerrar}
      titulo={info?.nombre}
      testID="hoja-objetivos"
      pie={
        <Boton
          etiqueta={t("objetivos.listo")}
          disabled={resultado.errores.length > 0}
          onPress={() => onListo(resultado.candidato)}
          testID="objetivos-listo"
        />
      }
    >
      <Texto tamanio="sm" tono="muted">{t("objetivos.ayuda", { tipo: etiquetas.tipoEjercicio[tipo] })}</Texto>
      <View style={{ flexDirection: "row", gap: tokens.space3 }}>
        <Paso etiqueta={t("objetivos.series")} valor={e.series} paso={1} min={1} max={20} onCambio={(v) => cambiar({ series: v })} testID="objetivo-series" />
        {campos.includes("pesoKg") ? (
          <View style={{ flex: 1 }}>
            <CampoTexto
              etiqueta={t(etiquetaPeso, { unidad })}
              value={e.peso}
              onChangeText={(peso) => cambiar({ peso })}
              keyboardType="decimal-pad"
              error={conError("pesoObjetivoKg")}
              testID="objetivo-peso"
            />
          </View>
        ) : null}
      </View>
      {campos.includes("reps") ? (
        <View style={{ gap: tokens.space2 }}>
          <Texto tamanio="sm" peso="medium">{t("objetivos.repeticiones")}</Texto>
          <SelectorSegmentado<"fijas" | "rango">
            etiqueta={t("objetivos.repeticiones")}
            seleccionado={e.modoReps}
            onCambio={(modoReps) => cambiar({ modoReps })}
            opciones={[
              { valor: "fijas", etiqueta: t("objetivos.fijas") },
              { valor: "rango", etiqueta: t("objetivos.rango") },
            ]}
          />
          {e.modoReps === "fijas" ? (
            <CampoTexto etiqueta={t("objetivos.reps")} value={e.reps} onChangeText={(reps) => cambiar({ reps })} keyboardType="number-pad" error={conError("repsObjetivo")} testID="objetivo-reps" />
          ) : (
            <View style={{ flexDirection: "row", gap: tokens.space3 }}>
              <View style={{ flex: 1 }}>
                <CampoTexto etiqueta={t("objetivos.minimo")} value={e.repsMin} onChangeText={(repsMin) => cambiar({ repsMin })} keyboardType="number-pad" error={conError("repsMin") ?? conError("repsMax")} testID="objetivo-reps-min" />
              </View>
              <View style={{ flex: 1 }}>
                <CampoTexto etiqueta={t("objetivos.maximo")} value={e.repsMax} onChangeText={(repsMax) => cambiar({ repsMax })} keyboardType="number-pad" error={conError("repsMax")} testID="objetivo-reps-max" />
              </View>
            </View>
          )}
          {resultado.mensaje ? <Texto tamanio="xs" tono="peligro" testID="error-objetivos">{resultado.mensaje}</Texto> : null}
        </View>
      ) : null}
      {campos.includes("duracionS") ? (
        <View style={{ flexDirection: "row" }}>
          <Paso etiqueta={t("objetivos.duracion")} valor={e.duracion} paso={PASO_TIEMPO_S} min={PASO_TIEMPO_S} max={86400} formato={formatearDuracion} onCambio={(v) => cambiar({ duracion: v })} testID="objetivo-duracion" />
        </View>
      ) : null}
      {campos.includes("distanciaM") ? (
        <CampoTexto etiqueta={t("objetivos.distancia")} value={e.distancia} onChangeText={(distancia) => cambiar({ distancia })} keyboardType="decimal-pad" error={conError("distanciaObjetivoM")} testID="objetivo-distancia" />
      ) : null}
      <View style={{ gap: tokens.space1 }}>
        <View style={{ flexDirection: "row" }}>
          <Paso etiqueta={t("objetivos.descanso")} valor={e.descanso} paso={PASO_TIEMPO_S} min={0} max={3600} formato={formatearDuracion} onCambio={(v) => cambiar({ descanso: v })} testID="objetivo-descanso" />
        </View>
        <Texto tamanio="xs" tono="muted">{t("objetivos.descansoAyuda")}</Texto>
      </View>
      <CampoTexto etiqueta={t("objetivos.notas")} placeholder={t("objetivos.notasPlaceholder")} value={e.notas} onChangeText={(notas) => cambiar({ notas })} maxLength={500} testID="objetivo-notas" />
    </Hoja>
  );
}
