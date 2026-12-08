import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { MOMENTOS_COMIDA, type FechaISO } from "@app/shared";
import { useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { AccesoMisAlimentos, AguaTarjeta, AvisoDeshacer, MomentoDelDia, ResumenDelDiaTarjeta, SelectorDia } from "@/componentes/nutricion/Diario";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { deshacerBorrado, useAguaDelDia, useBorradoPendiente, useResumenDelDia } from "@/estado/diario";
import { useMetasDeHoy } from "@/estado/metas";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoKcal } from "@/lib/diario";
import { hoyIso } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/** Estado centrado de la pestaña cuando falta el consentimiento (mockup 7 y 8). */
function EstadoNutricion({
  bloqueada,
  children,
}: {
  bloqueada: boolean;
  children: ReactNode;
}) {
  const { tokens } = useApariencia();
  return (
    <View style={{ alignItems: "center", gap: tokens.space4, paddingVertical: tokens.space8 }} testID={bloqueada ? "nutricion-bloqueada" : "nutricion-sin-consentimiento"}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bloqueada ? tokens.colorWarningSoft : tokens.brandAccentSoft,
        }}
      >
        <MaterialCommunityIcons
          name={bloqueada ? "lock-outline" : "food-apple-outline"}
          size={36}
          color={bloqueada ? tokens.colorWarning : tokens.brandAccentText}
        />
      </View>
      <Texto tamanio="2xl" peso="bold" centrado accessibilityRole="header">
        {bloqueada ? t("nutricionConsentimiento.bloqueadaTitulo") : t("nutricionConsentimiento.activarTitulo")}
      </Texto>
      <Texto tono="muted" centrado style={{ maxWidth: 300 }}>
        {bloqueada ? t("nutricionConsentimiento.bloqueadaTexto") : t("nutricionConsentimiento.activarTexto")}
      </Texto>
      <View style={{ alignSelf: "stretch", gap: tokens.space3, marginTop: tokens.space2 }}>{children}</View>
    </View>
  );
}

/**
 * Con el consentimiento: el diario del día elegido (C-23) — resumen contra la meta, los 5 momentos
 * y el agua. Sin metas, el resumen muestra lo comido y la acción de configurarlas (C-22).
 */
function ConConsentimiento({ fecha, onFecha }: { fecha: FechaISO; onFecha: (f: FechaISO) => void }) {
  const { tokens } = useApariencia();
  const hoy = hoyIso();
  const conectado = useHayRed();
  const borrado = useBorradoPendiente();
  const ocultos = useMemo(() => (borrado ? [borrado.item.id] : []), [borrado]);
  const resumen = useResumenDelDia(fecha, ocultos);
  const { agua, sumar, quitar } = useAguaDelDia(fecha);
  const { configuracion } = useMetasDeHoy();
  const descanso = configuracion.find((m) => m.tipoDia === "descanso");

  return (
    <>
      <SelectorDia fecha={fecha} hoy={hoy} onCambio={onFecha} />
      {!conectado ? (
        <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} testID="sin-conexion" />
      ) : null}
      {resumen.cargando ? (
        <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("diario.cargando")} />
      ) : resumen.error ? (
        <View style={{ gap: tokens.space3 }}>
          <Aviso tono="error" texto={t("diario.errorCarga")} testID="error-diario" />
          <Boton etiqueta={t("nutricion.reintentar")} variante="secundario" onPress={resumen.reintentar} />
        </View>
      ) : (
        <>
          <ResumenDelDiaTarjeta resumen={resumen} />
          {resumen.metasDistintas && fecha === hoy ? (
            <Texto tamanio="sm" tono="muted">
              {resumen.huboEntreno
                ? t("nutricion.explicacionEntreno", { kcal: formatoKcal(descanso?.kcal ?? resumen.meta?.kcal ?? 0) })
                : t("nutricion.explicacionDescanso")}
            </Texto>
          ) : null}
          {MOMENTOS_COMIDA.map((m) => (
            <MomentoDelDia
              key={m}
              momento={m}
              items={resumen.items.filter((i) => i.momento === m)}
              subtotal={resumen.totales.porMomento[m]}
              agregarDeshabilitado={!conectado}
              onAgregar={() => router.push({ pathname: "/nutricion/agregar", params: { fecha, momento: m } })}
              onItem={(i) =>
                router.push({ pathname: i.recetaId ? "/nutricion/detalle-receta" : "/nutricion/alimento", params: { fecha, momento: i.momento, itemId: i.id } })
              }
            />
          ))}
          <AguaTarjeta
            agua={agua.data ?? { totalMl: 0, ultimaId: null }}
            metaMl={resumen.meta?.aguaMl ?? null}
            deshabilitado={!conectado || sumar.isPending || quitar.isPending}
            onSumar={() => sumar.mutate()}
            onQuitar={() => quitar.mutate()}
          />
          <AccesoMisAlimentos />
          <Aviso texto={t("diario.avisoEstimado")} />
        </>
      )}
    </>
  );
}

export default function Nutricion() {
  const { servicio } = useCadenaDeLaApp();
  const { vigente, otorgar, nutricionBloqueada } = useConsentimientos();
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fecha, setFecha] = useState<FechaISO>(hoyIso());
  const borrado = useBorradoPendiente();
  const conConsentimiento = !!vigente("registro_nutricional");

  const activar = async () => {
    setActivando(true);
    setError(null);
    const r = await otorgar(["registro_nutricional"]);
    setActivando(false);
    if (!r.ok) setError(r.mensaje);
  };

  return (
    <Pantalla flotante={conConsentimiento && borrado ? <AvisoDeshacer nombre={borrado.item.nombre} onDeshacer={deshacerBorrado} /> : null}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("nutricion.titulo")}</Texto>
      {conConsentimiento ? (
        <ConConsentimiento fecha={fecha} onFecha={setFecha} />
      ) : nutricionBloqueada ? (
        <EstadoNutricion bloqueada>
          <Boton etiqueta={t("nutricionConsentimiento.pedirAutorizacion")} variante="secundario" grande disabled />
        </EstadoNutricion>
      ) : (
        <EstadoNutricion bloqueada={false}>
          {error ? <Aviso tono="error" texto={error} testID="error-nutricion" /> : null}
          <Boton
            etiqueta={t("nutricionConsentimiento.activar")}
            etiquetaCargando={t("nutricionConsentimiento.activando")}
            grande
            cargando={activando}
            disabled={servicio === "suspendido"}
            onPress={() => void activar()}
          />
          <Boton
            etiqueta={t("nutricionConsentimiento.verQueIncluye")}
            variante="fantasma"
            onPress={() => router.push("/legal/registro_nutricional")}
          />
        </EstadoNutricion>
      )}
      {conConsentimiento ? null : <Aviso texto={t("nutricion.avisoProfesional")} />}
    </Pantalla>
  );
}
