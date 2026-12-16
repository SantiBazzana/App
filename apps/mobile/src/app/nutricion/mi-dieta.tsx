import { DIAS_DE_DIETA, diaDeSemana, fechaLocal, MOMENTOS_COMIDA, type DiaDeDieta } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { AvisoDeCarga, BotonCargar, HojaRepetirCarga, useCargaDeDieta } from "@/componentes/nutricion/CargarDieta";
import { ItemsDeDieta, kcalDe } from "@/componentes/nutricion/Dieta";
import { HojaConfirmar } from "@/componentes/profesionales/Piezas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useMiDieta, useMiNutricionista } from "@/estado/nutricionista";
import { t } from "@/i18n/t";
import { formatoKcal } from "@/lib/diario";
import { hoyIso } from "@/lib/fecha";
import { quitarMiDieta } from "@/lib/nutricionista";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

const diaMes = (iso: string) => {
  const [, m = "", d = ""] = fechaLocal(new Date(iso), zonaDelTelefono()).split("-");
  return `${d}/${m}`;
};

/** C-55 (mockups A5 y A8): la dieta publicada, por día, también sin conexión. */
export default function MiDietaPantalla() {
  const { tokens } = useApariencia();
  const { cadena } = useCadenaDeLaApp();
  const { cargando, datos, copiaDel, recargar } = useMiDieta();
  const { datos: nutricionista } = useMiNutricionista();
  const [dia, setDia] = useState<DiaDeDieta>(diaDeSemana(hoyIso()));
  const [confirmar, setConfirmar] = useState(false);
  const [quitando, setQuitando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dieta = datos?.dieta ?? null;
  const carga = useCargaDeDieta();
  const hoy = diaDeSemana(hoyIso());

  const quitar = async () => {
    if (!cadena) return;
    setQuitando(true);
    const r = await quitarMiDieta(cadena.id);
    setQuitando(false);
    setConfirmar(false);
    if (!r.ok) setError(r.mensaje);
    await recargar();
  };

  const delDia = dieta?.items.filter((i) => i.dia === dia) ?? [];
  const total = kcalDe(delDia);
  const sinValores = delDia.filter((i) => i.kcal === null).length;

  return (
    <PantallaAcceso volver={t("dieta.volver")} flotante={<AvisoDeCarga carga={carga} />}>
      {cargando ? <ActivityIndicator color={tokens.brandAccent} /> : null}
      {error ? <Aviso tono="error" texto={error} /> : null}
      {!cargando && !dieta ? <Texto tono="muted">{t("dieta.sinDieta")}</Texto> : null}
      {dieta ? (
        <>
          {!datos?.seguimiento ? <Aviso tono="advertencia" titulo={t("dieta.sinSeguimientoTitulo")} texto={t("dieta.sinSeguimientoTexto")} testID="sin-seguimiento" /> : null}
          {copiaDel ? <Aviso titulo={t("dieta.sinConexionTitulo")} texto={t("dieta.sinConexionTexto", { fecha: diaMes(copiaDel) })} testID="dieta-sin-conexion" /> : null}
          <View>
            <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{dieta.nombre}</Texto>
            <Texto tamanio="sm" tono="muted">
              {dieta.autor ? t("dieta.laArmo", { autor: dieta.autor, fecha: diaMes(dieta.publicadaEn) }) : t("dieta.publicadaEl", { fecha: diaMes(dieta.publicadaEn) })}
            </Texto>
          </View>
          <View style={{ flexDirection: "row", gap: tokens.space1 }} accessibilityRole="tablist">
            {DIAS_DE_DIETA.map((d) => (
              <Pressable
                key={d}
                accessibilityRole="tab"
                accessibilityLabel={t(`dieta.dias.${d}`)}
                accessibilityState={{ selected: d === dia }}
                onPress={() => setDia(d)}
                testID={`dia-dieta-${d}`}
                style={{
                  flex: 1,
                  minHeight: tokens.touchMin,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: tokens.radiusMd,
                  borderWidth: 1,
                  borderColor: d === dia ? tokens.brandAccent : tokens.colorBorder,
                  backgroundColor: d === dia ? tokens.brandAccentSoft : tokens.colorSurface,
                }}
              >
                <Texto tamanio="sm" peso="semibold" tono={d === dia ? "normal" : "muted"}>{t(`dieta.dias.${d}`).slice(0, 2)}</Texto>
              </Pressable>
            ))}
          </View>
          <Tarjeta style={{ gap: tokens.space1 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Texto peso="bold">{t(`dieta.dias.${dia}`)}</Texto>
              <Texto peso="bold">{t("dieta.kcal", { kcal: formatoKcal(total.kcal) })}</Texto>
            </View>
            <Texto tamanio="sm" tono="muted">
              {t("dieta.macros", { p: Math.round(total.proteinasG), c: Math.round(total.carbohidratosG), g: Math.round(total.grasasG) })}
              {sinValores > 0 ? ` · ${t("dieta.sinValores", { n: sinValores })}` : ""}
            </Texto>
          </Tarjeta>
          {dieta.indicaciones ? <Aviso titulo={t("dieta.indicaciones")} texto={dieta.indicaciones} /> : null}
          {dia !== hoy && delDia.length > 0 ? (
            <Texto tamanio="sm" tono="muted">
              {t("dieta.otroDia", { dia: t(`dieta.dias.${dia}`).toLowerCase(), hoy: t(`dieta.dias.${hoy}`).toLowerCase() })}
            </Texto>
          ) : null}
          {delDia.length === 0 ? <Texto tono="muted">{t("dieta.diaVacio")}</Texto> : null}
          {MOMENTOS_COMIDA.map((m) => {
            const items = delDia.filter((i) => i.momento === m);
            return items.length === 0 ? null : (
              <Tarjeta key={m} style={{ gap: tokens.space3 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Texto peso="bold">{t(`dieta.momentos.${m}`)}</Texto>
                  <Texto tamanio="sm" tono="muted">{t("dieta.kcal", { kcal: formatoKcal(kcalDe(items).kcal) })}</Texto>
                </View>
                <ItemsDeDieta items={items} />
                <BotonCargar carga={carga} dia={dia} momento={m} items={items} />
              </Tarjeta>
            );
          })}
          {!datos?.seguimiento && !copiaDel ? (
            <>
              {nutricionista && nutricionista.disponibles > 0 ? (
                <Boton etiqueta={t("nutricionista.elegirBoton")} onPress={() => router.push("/nutricion/nutricionista")} />
              ) : null}
              <Boton etiqueta={t("dieta.quitar")} variante="secundario" onPress={() => setConfirmar(true)} testID="quitar-dieta" />
            </>
          ) : null}
        </>
      ) : null}
      <HojaRepetirCarga carga={carga} />
      <HojaConfirmar
        visible={confirmar}
        titulo={t("dieta.quitarTitulo")}
        texto={t("dieta.quitarTexto")}
        confirmar={t("dieta.quitar")}
        cargando={quitando}
        onConfirmar={() => void quitar()}
        onCancelar={() => setConfirmar(false)}
      />
    </PantallaAcceso>
  );
}
