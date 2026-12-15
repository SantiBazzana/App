import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Aviso, EstadoVacio, SelectorSegmentado } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { AdministrarZonas } from "@/componentes/cuerpo/Zonas";
import { Fotos } from "@/componentes/cuerpo/Fotos";
import { Medidas } from "@/componentes/cuerpo/Medidas";
import { NuevaMedicion } from "@/componentes/cuerpo/NuevaMedicion";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { useCuerpo, useInvalidarCuerpo } from "@/estado/cuerpo";
import { useContextoEjercicios } from "@/estado/ejercicios";
import { usePreferencias } from "@/estado/preferencias";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { edadParaFotos } from "@/lib/cuerpo";
import type { MedicionCorporal } from "@app/shared";
import { hoyIso } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/** Cuerpo (C-34): consentimiento, medidas y fotos de progreso. Es solo con conexión (design D4). */

type Vista = "medidas" | "fotos";

export default function Cuerpo() {
  const { tokens } = useApariencia();
  const { gimnasioId } = useContextoEjercicios();
  const { servicio } = useCadenaDeLaApp();
  const { vigente, otorgar, edad, nutricionBloqueada, faltaFechaNacimiento } = useConsentimientos();
  const { preferencias } = usePreferencias();
  const conectado = useHayRed();
  const consentido = !!vigente("medidas_corporales");
  const cuerpo = useCuerpo(consentido);
  const invalidar = useInvalidarCuerpo();
  const hoy = hoyIso();

  const [vista, setVista] = useState<Vista>("medidas");
  const [medicion, setMedicion] = useState<MedicionCorporal | "nueva" | null>(null);
  const [zonas, setZonas] = useState(false);
  const [activando, setActivando] = useState(false);
  const [errorConsentimiento, setErrorConsentimiento] = useState<string | null>(null);

  const barra = <BarraNavegacion titulo={t("cuerpo.titulo")} respaldo="/progreso" />;

  if (!consentido) {
    // Menor sin autorización o sin fecha: se explica antes de pedir (mismo criterio que el registro nutricional).
    const bloqueo = faltaFechaNacimiento ? "cuerpo.necesitaFecha" : nutricionBloqueada ? "cuerpo.necesitaTutor" : null;
    const suspendida = servicio === "suspendido";
    return (
      <PantallaEjercicios testID="pantalla-cuerpo">
        {barra}
        <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
          {errorConsentimiento ? <Aviso tono="error" texto={errorConsentimiento} testID="error-consentimiento" /> : null}
          <EstadoVacio icono={null} titulo={t("cuerpo.pedirTitulo")} texto={t("cuerpo.pedirTexto")}>
            {bloqueo ? <Aviso tono="advertencia" texto={t(bloqueo)} testID="aviso-bloqueo" /> : null}
            <Boton
              etiqueta={t("cuerpo.pedirActivar")}
              grande
              disabled={!!bloqueo || suspendida || activando}
              cargando={activando}
              onPress={async () => {
                setErrorConsentimiento(null);
                setActivando(true);
                const r = await otorgar(["medidas_corporales"]);
                setActivando(false);
                if (!r.ok) setErrorConsentimiento(r.mensaje);
              }}
              testID="activar-cuerpo"
            />
            <Boton etiqueta={t("cuerpo.pedirVerTexto")} variante="fantasma" onPress={() => router.push("/legal/medidas_corporales")} testID="ver-texto-cuerpo" />
          </EstadoVacio>
        </ScrollView>
      </PantallaEjercicios>
    );
  }

  const sinConexion = !conectado && !cuerpo.data;
  const mayor = edad ? edadParaFotos(edad, hoy) : "sin_fecha";

  return (
    <PantallaEjercicios testID="pantalla-cuerpo">
      {barra}
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space8 }}>
        {!conectado ? <Aviso tono="advertencia" titulo={t("cuerpo.sinConexionTitulo")} texto={t("cuerpo.sinConexionTexto")} testID="aviso-sin-conexion" /> : null}
        <SelectorSegmentado
          etiqueta={t("cuerpo.vista")}
          opciones={[
            { valor: "medidas" as const, etiqueta: t("cuerpo.seccionMedidas") },
            { valor: "fotos" as const, etiqueta: t("cuerpo.seccionFotos") },
          ]}
          seleccionado={vista}
          onCambio={setVista}
        />
        {cuerpo.isPending && !sinConexion ? (
          <View style={{ alignItems: "center", padding: tokens.space6 }}>
            <ActivityIndicator accessibilityLabel={t("cuerpo.cargando")} color={tokens.brandAccentText} />
          </View>
        ) : cuerpo.isError || !cuerpo.data ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="error" titulo={t("cuerpo.errorTitulo")} texto={t("cuerpo.errorTexto")} testID="aviso-error" />
            <Boton etiqueta={t("cuerpo.reintentar")} variante="secundario" onPress={() => void cuerpo.refetch()} testID="reintentar" />
          </View>
        ) : vista === "medidas" ? (
          <Medidas
            datos={cuerpo.data}
            unidadPeso={preferencias.unidadPeso}
            hoy={hoy}
            onNueva={() => setMedicion("nueva")}
            onEditar={setMedicion}
            onZonas={() => setZonas(true)}
          />
        ) : (
          <Fotos
            gimnasioId={gimnasioId!}
            fotos={cuerpo.data.fotos}
            hoy={hoy}
            esMayor={mayor === "mayor"}
            sinFecha={mayor === "sin_fecha"}
            onCambio={() => void invalidar()}
          />
        )}
        <Texto tamanio="xs" tono="muted">{t("cuerpo.tarjetaTexto")}</Texto>
      </ScrollView>

      {cuerpo.data && gimnasioId ? (
        <>
          {medicion ? (
            <NuevaMedicion
              key={medicion === "nueva" ? "nueva" : medicion.id}
              visible
              gimnasioId={gimnasioId}
              unidadPeso={preferencias.unidadPeso}
              zonas={cuerpo.data.zonas.filter((z) => !z.archivada)}
              medicion={medicion === "nueva" ? null : medicion}
              valoresDeZona={cuerpo.data.valoresDeZona}
              onCerrar={() => setMedicion(null)}
              onGuardada={() => {
                setMedicion(null);
                void invalidar();
              }}
            />
          ) : null}
          <AdministrarZonas visible={zonas} gimnasioId={gimnasioId} zonas={cuerpo.data.zonas} onCerrar={() => setZonas(false)} onCambio={() => void invalidar()} />
        </>
      ) : null}
    </PantallaEjercicios>
  );
}
