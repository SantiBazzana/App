import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { EstadoVacio, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { usePreferencias } from "@/estado/preferencias";
import { useProgreso } from "@/estado/progreso";
import { tituloSesionVacia, useEmpezarSesion } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { formatearPeso } from "@/lib/formato";
import { estaSemana, zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

function fechaDeHoy(): string {
  const texto = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function Dato({ valor, etiqueta, testID }: { valor: string; etiqueta: string; testID?: string }) {
  return (
    <View style={{ flex: 1 }} testID={testID}>
      <Texto tamanio="xl" peso="bold">{valor}</Texto>
      <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
    </View>
  );
}

export default function Inicio() {
  const { tokens } = useApariencia();
  const { perfil, preferencias } = usePreferencias();
  const sesionNueva = useEmpezarSesion();
  const { entrenamientos, origen } = useProgreso();
  const semana = useMemo(() => estaSemana(entrenamientos, new Date(), zonaDelTelefono()), [entrenamientos]);
  return (
    <Pantalla>
      <View>
        <Texto tamanio="2xl" peso="bold">
          {perfil.nombre ? t("inicio.saludo", { nombre: perfil.nombre }) : t("inicio.saludoSinNombre")}
        </Texto>
        <Texto tamanio="sm" tono="muted">{fechaDeHoy()}</Texto>
      </View>
      <Tarjeta testID="tarjeta-semana">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2 }}>
          <Texto tamanio="sm" tono="muted" peso="semibold" mayusculas>{t("inicio.estaSemana")}</Texto>
          {origen === "sin_conexion" ? <Texto tamanio="xs" tono="muted" testID="inicio-sin-conexion">{t("inicio.sinConexion")}</Texto> : null}
        </View>
        <View style={{ flexDirection: "row", gap: tokens.space2 }}>
          <Dato valor={String(semana.entrenamientos)} etiqueta={t("inicio.entrenamientos")} testID="inicio-entrenamientos" />
          <Dato valor={String(semana.racha)} etiqueta={t("inicio.semanasDeRacha")} testID="inicio-racha" />
          <Dato valor={formatearPeso(semana.volumenKg, preferencias.unidadPeso)} etiqueta={t("inicio.volumen")} testID="inicio-volumen" />
        </View>
        <Boton etiqueta={t("inicio.verProgreso")} variante="secundario" onPress={() => router.push("/progreso")} testID="ver-progreso" />
      </Tarjeta>
      {semana.entrenamientos === 0 ? (
        <EstadoVacio
          icono={<MaterialCommunityIcons name="dumbbell" size={28} color={tokens.brandAccentText} />}
          titulo={t("inicio.vacioTitulo")}
          texto={t("inicio.vacioTexto")}
        >
          <Boton
            etiqueta={t("inicio.empezar")}
            grande
            disabled={!sesionNueva.disponible}
            onPress={() => sesionNueva.empezar({ titulo: tituloSesionVacia() })}
            testID="empezar-inicio"
          />
        </EstadoVacio>
      ) : (
        <Boton
          etiqueta={t("inicio.empezar")}
          grande
          disabled={!sesionNueva.disponible}
          onPress={() => sesionNueva.empezar({ titulo: tituloSesionVacia() })}
          testID="empezar-inicio"
        />
      )}
      {sesionNueva.dialogo}
    </Pantalla>
  );
}
