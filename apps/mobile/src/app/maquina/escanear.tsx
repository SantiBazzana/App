import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { EscanerQr } from "@/componentes/EscanerQr";
import { t } from "@/i18n/t";
import { codigoDeMaquinaDesdeQr, normalizarCodigoMaquina } from "@/lib/maquinas";
import { useApariencia } from "@/tema/apariencia";

/** Escanear el QR de una máquina o escribir su código (C-38, mockup 9). */
export default function EscanearMaquina() {
  const { tokens } = useApariencia();
  const [camara, setCamara] = useState(true);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);

  const abrir = (codigo: string) => router.replace({ pathname: "/maquina/[codigo]", params: { codigo } });

  const leido = (datos: string) => {
    const codigo = codigoDeMaquinaDesdeQr(datos);
    // Un QR que no es de una máquina (otra cosa, o una invitación) cae en "No encontramos esa máquina".
    abrir(codigo ?? "-");
  };

  const buscar = () => {
    const codigo = normalizarCodigoMaquina(texto);
    if (!codigo) {
      setError(t("maquina.codigoInvalido"));
      return;
    }
    abrir(codigo);
  };

  return (
    <PantallaEjercicios testID="escanear-maquina">
      <BarraNavegacion
        titulo={t("maquina.escanearTitulo")}
        respaldo="/entrenamiento"
        izquierda={<BotonIcono icono="chevron-left" etiqueta={t("acceso.volver")} onPress={() => volver("/entrenamiento")} />}
      />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }} keyboardShouldPersistTaps="handled">
        {camara ? <EscanerQr variante="recuadro" apunta={t("maquina.apunta")} alLeer={leido} alCancelar={() => setCamara(false)} /> : null}
        <View style={{ gap: tokens.space3 }}>
          <CampoTexto
            etiqueta={t("maquina.codigoManual")}
            ayuda={t("maquina.codigoAyuda")}
            error={error ?? undefined}
            value={texto}
            onChangeText={(v) => {
              setTexto(v);
              setError(null);
            }}
            placeholder="K7P2 QX9M HT4W"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={16}
            returnKeyType="search"
            onSubmitEditing={buscar}
            testID="codigo-maquina"
          />
          <Boton etiqueta={t("maquina.buscar")} variante="secundario" onPress={buscar} testID="buscar-maquina" />
          {!camara ? <Boton etiqueta={t("maquina.usarCamara")} variante="fantasma" onPress={() => setCamara(true)} /> : null}
        </View>
      </ScrollView>
    </PantallaEjercicios>
  );
}
