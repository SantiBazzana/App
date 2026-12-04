import { MaterialCommunityIcons } from "@expo/vector-icons";
import { View } from "react-native";
import { EstadoVacio, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { usePreferencias } from "@/estado/preferencias";
import { tituloSesionVacia, useEmpezarSesion } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { formatearPeso } from "@/lib/formato";
import { useApariencia } from "@/tema/apariencia";

function fechaDeHoy(): string {
  const texto = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function Dato({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Texto tamanio="xl" peso="bold">{valor}</Texto>
      <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
    </View>
  );
}

export default function Inicio() {
  const { tokens } = useApariencia();
  const { perfil, preferencias } = usePreferencias();
  const sesionNueva = useEmpezarSesion();
  return (
    <Pantalla>
      <View>
        <Texto tamanio="2xl" peso="bold">
          {perfil.nombre ? t("inicio.saludo", { nombre: perfil.nombre }) : t("inicio.saludoSinNombre")}
        </Texto>
        <Texto tamanio="sm" tono="muted">{fechaDeHoy()}</Texto>
      </View>
      <Tarjeta>
        <Texto tamanio="sm" tono="muted" peso="semibold" mayusculas>{t("inicio.estaSemana")}</Texto>
        <View style={{ flexDirection: "row", gap: tokens.space2 }}>
          <Dato valor="0" etiqueta={t("inicio.entrenamientos")} />
          <Dato valor="0" etiqueta={t("inicio.semanasDeRacha")} />
          <Dato valor={formatearPeso(0, preferencias.unidadPeso)} etiqueta={t("inicio.volumen")} />
        </View>
      </Tarjeta>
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
      {sesionNueva.dialogo}
    </Pantalla>
  );
}
