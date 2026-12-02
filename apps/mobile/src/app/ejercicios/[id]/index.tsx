import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CAMPOS_POR_TIPO_EJERCICIO, etiquetas, type CampoSerie } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState, type ComponentProps } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Aviso, Chip, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, Dialogo, EstadoCentrado, Hoja, MarcaAmbito, MediaEjercicio, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useContextoEjercicios, useEjercicio, useMutacionesEjercicio } from "@/estado/ejercicios";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { codigoDeError, esAccionPropia, type Ejercicio } from "@/lib/ejercicios";
import { useApariencia } from "@/tema/apariencia";

function Columnas({ ejercicio }: { ejercicio: Ejercicio }) {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const nombre: Record<CampoSerie, string> = {
    pesoKg: preferencias.unidadPeso.toUpperCase(),
    reps: t("fichaEjercicio.columnaReps"),
    duracionS: t("fichaEjercicio.columnaTiempo"),
    distanciaM: t("fichaEjercicio.columnaDistancia"),
  };
  return (
    <View style={{ flexDirection: "row", gap: tokens.space1 }}>
      {CAMPOS_POR_TIPO_EJERCICIO[ejercicio.tipo].map((campo) => (
        <View key={campo} style={{ paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusSm, backgroundColor: tokens.colorSurface2 }}>
          <Texto tamanio="xs" peso="bold" tono="muted">{nombre[campo]}</Texto>
        </View>
      ))}
    </View>
  );
}

function Seccion({ titulo, texto }: { titulo: string; texto: string | null }) {
  if (!texto) return null;
  return (
    <Tarjeta>
      <Texto peso="bold" accessibilityRole="header">{titulo}</Texto>
      {texto.split("\n").filter((l) => l.trim()).map((linea, i) => (
        <Texto key={i} tamanio="sm">{linea}</Texto>
      ))}
    </Tarjeta>
  );
}

function OpcionMenu({ icono, texto, peligro, onPress }: { icono: ComponentProps<typeof MaterialCommunityIcons>["name"]; texto: string; peligro?: boolean; onPress: () => void }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchPrimary, paddingHorizontal: tokens.space2 }}
    >
      <MaterialCommunityIcons name={icono} size={22} color={peligro ? tokens.colorDanger : tokens.colorText} />
      <Texto tono={peligro ? "peligro" : "normal"} peso="medium">{texto}</Texto>
    </Pressable>
  );
}

export default function FichaEjercicio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useApariencia();
  const { nombre: nombreCadena } = useCadenaDeLaApp();
  const { usuarioId, soloLectura } = useContextoEjercicios();
  const consulta = useEjercicio(id);
  const { duplicar, borrar } = useMutacionesEjercicio();
  const [menu, setMenu] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const ejercicio = consulta.data;
  const propio = !!ejercicio && esAccionPropia(ejercicio, usuarioId);

  const duplicarYAbrir = async () => {
    if (!ejercicio) return;
    setMenu(false);
    setErrorAccion(null);
    try {
      const copia = await duplicar.mutateAsync(ejercicio.id);
      router.replace(`/ejercicios/${copia}`);
    } catch (e) {
      setErrorAccion(t(`formEjercicio.errores.${codigoDeError(e)}`));
    }
  };
  const borrarYVolver = async () => {
    if (!ejercicio) return;
    try {
      await borrar.mutateAsync({ id: ejercicio.id, mediaPath: ejercicio.mediaPath });
      setConfirmarBorrado(false);
      volver("/ejercicios");
    } catch (e) {
      setConfirmarBorrado(false);
      setErrorAccion(t(`formEjercicio.errores.${codigoDeError(e)}`));
    }
  };

  if (consulta.isPending) {
    return (
      <PantallaEjercicios>
        <BarraNavegacion />
        <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />
      </PantallaEjercicios>
    );
  }
  if (!ejercicio) {
    const codigo = codigoDeError(consulta.error);
    return (
      <PantallaEjercicios>
        <BarraNavegacion />
        {codigo === "SIN_CONEXION" ? (
          <EstadoCentrado icono="wifi-off" titulo={t("ejercicios.sinConexionTitulo")} texto={t("ejercicios.sinConexionTexto")} testID="sin-conexion">
            <Boton etiqueta={t("ejercicios.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
          </EstadoCentrado>
        ) : (
          <EstadoCentrado icono="dumbbell" titulo={t("fichaEjercicio.inexistenteTitulo")} texto={t("fichaEjercicio.inexistenteTexto")} testID="ejercicio-inexistente" />
        )}
      </PantallaEjercicios>
    );
  }

  const secundarios = ejercicio.musculosSecundarios.map((m) => etiquetas.musculo[m]);

  return (
    <PantallaEjercicios testID="ficha-ejercicio">
      <BarraNavegacion
        derecha={
          propio && !soloLectura ? <BotonIcono icono="dots-horizontal" etiqueta={t("fichaEjercicio.masAcciones")} onPress={() => setMenu(true)} testID="mas-acciones" /> : undefined
        }
      />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
        {soloLectura ? (
          <Aviso tono="advertencia" titulo={t("ejercicios.suspendidoTitulo")} texto={t("ejercicios.suspendidoTexto", { cadena: nombreCadena })} testID="ejercicios-suspendido" />
        ) : null}
        <MediaEjercicio ejercicio={ejercicio} tamanio="ficha" />
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
          <Texto tamanio="2xl" peso="bold" accessibilityRole="header" style={{ flex: 1 }}>{ejercicio.nombre}</Texto>
          <MarcaAmbito ambito={ejercicio.ambito} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
          <Chip texto={etiquetas.equipamiento[ejercicio.equipamiento]} />
          <Chip texto={etiquetas.musculo[ejercicio.musculoPrimario]} acento />
          {secundarios.map((m) => (
            <Chip key={m} texto={m} />
          ))}
        </View>
        <Tarjeta style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <View style={{ flexShrink: 1 }}>
            <Texto peso="bold">{etiquetas.tipoEjercicio[ejercicio.tipo]}</Texto>
            <Texto tamanio="xs" tono="muted">{etiquetas.registroTipoEjercicio[ejercicio.tipo]}</Texto>
          </View>
          <Columnas ejercicio={ejercicio} />
        </Tarjeta>
        <Seccion titulo={t("fichaEjercicio.instrucciones")} texto={ejercicio.instrucciones} />
        <Seccion titulo={t("fichaEjercicio.erroresComunes")} texto={ejercicio.erroresComunes} />
        <Tarjeta>
          <Texto peso="bold" accessibilityRole="header">{t("fichaEjercicio.historial")}</Texto>
          <View style={{ flexDirection: "row", gap: tokens.space3, alignItems: "center" }}>
            <MaterialCommunityIcons name="history" size={22} color={tokens.colorTextMuted} />
            <Texto tamanio="sm" tono="muted" style={{ flexShrink: 1 }}>{t("fichaEjercicio.historialVacio")}</Texto>
          </View>
        </Tarjeta>
        {errorAccion ? <Aviso tono="error" texto={errorAccion} testID="error-accion" /> : null}
      </ScrollView>
      {!propio || soloLectura ? (
        <View style={{ padding: tokens.space4, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
          <Boton
            etiqueta={t("fichaEjercicio.duplicar")}
            variante="secundario"
            disabled={soloLectura}
            cargando={duplicar.isPending}
            etiquetaCargando={t("fichaEjercicio.duplicando")}
            onPress={() => void duplicarYAbrir()}
            testID="duplicar"
          />
        </View>
      ) : null}
      <Hoja visible={menu} onCerrar={() => setMenu(false)} testID="menu-acciones" pie={<Boton etiqueta={t("fichaEjercicio.cancelar")} variante="secundario" onPress={() => setMenu(false)} />}>
        {soloLectura ? null : (
          <>
            <OpcionMenu
              icono="pencil-outline"
              texto={t("fichaEjercicio.editar")}
              onPress={() => {
                setMenu(false);
                router.push(`/ejercicios/${ejercicio.id}/editar`);
              }}
            />
            <OpcionMenu icono="content-copy" texto={t("fichaEjercicio.duplicarCorto")} onPress={() => void duplicarYAbrir()} />
            <OpcionMenu
              icono="trash-can-outline"
              texto={t("fichaEjercicio.borrar")}
              peligro
              onPress={() => {
                setMenu(false);
                setConfirmarBorrado(true);
              }}
            />
          </>
        )}
      </Hoja>
      <Dialogo
        visible={confirmarBorrado}
        titulo={t("fichaEjercicio.borrarTitulo", { nombre: ejercicio.nombre })}
        texto={t("fichaEjercicio.borrarTexto")}
        confirmar={t("fichaEjercicio.borrar")}
        cargando={borrar.isPending}
        etiquetaCargando={t("fichaEjercicio.borrando")}
        onConfirmar={() => void borrarYVolver()}
        onCancelar={() => setConfirmarBorrado(false)}
      />
    </PantallaEjercicios>
  );
}
