import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { EstadoVacio, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { TarjetaDesafioInicio, TarjetaLogroNuevo } from "@/componentes/Desafios";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { useNoLeidos } from "@/estado/comentarios";
import { useSinLeer } from "@/estado/notificaciones";
import { useDesafios, useLogros } from "@/estado/desafios";
import { usePreferencias } from "@/estado/preferencias";
import { extracto, nombreDeAutor } from "@/lib/comentarios";
import { desafioDeInicio, logrosSinVer } from "@/lib/desafios";
import { useProgreso } from "@/estado/progreso";
import { tituloSesionVacia, useEmpezarSesion } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { fechaLarga } from "@/lib/fecha";
import { formatearPeso } from "@/lib/formato";
import { estaSemana, zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

function Dato({ valor, etiqueta, testID }: { valor: string; etiqueta: string; testID?: string }) {
  return (
    <View style={{ flex: 1 }} testID={testID}>
      <Texto tamanio="xl" peso="bold">{valor}</Texto>
      <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
    </View>
  );
}

/** C-40: aparece arriba solo si hay comentarios sin leer; tocarla abre la pantalla (mockup 1). */
function TarjetaComentarios({ cantidad, autor, texto }: { cantidad: number; autor: string; texto: string }) {
  const { tokens } = useApariencia();
  const titulo = t("comentarios.tarjetaTitulo");
  const etiquetaCantidad = cantidad === 1 ? t("comentarios.tarjetaUno") : t("comentarios.tarjetaVarios", { n: cantidad });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("comentarios.tarjetaAccesible", { cantidad: etiquetaCantidad, titulo })}
      onPress={() => router.push("/comentarios")}
      testID="tarjeta-comentarios"
    >
      <Tarjeta style={{ borderColor: tokens.brandAccent, backgroundColor: tokens.brandAccentSoft, gap: tokens.space2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
          <MaterialCommunityIcons name="message-text-outline" size={18} color={tokens.brandAccentText} />
          <Texto tamanio="xs" peso="bold" tono="acento" mayusculas style={{ flex: 1 }}>{etiquetaCantidad}</Texto>
          <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.brandAccentText} />
        </View>
        <Texto peso="bold">{titulo}</Texto>
        <Texto tamanio="sm" tono="muted" numberOfLines={2}>{t("comentarios.tarjetaExtracto", { autor, texto: extracto(texto) })}</Texto>
      </Tarjeta>
    </Pressable>
  );
}

/** C-43: la campana lleva a la bandeja y muestra cuántas notificaciones hay sin leer (mockup 1 de la app). */
function Campana({ sinLeer }: { sinLeer: number }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sinLeer > 0 ? t("notificaciones.campanaConNuevas", { n: sinLeer }) : t("notificaciones.campana")}
      onPress={() => router.push("/notificaciones")}
      hitSlop={8}
      testID="campana"
      style={{ width: tokens.touchMin, height: tokens.touchMin, alignItems: "center", justifyContent: "center" }}
    >
      <MaterialCommunityIcons name="bell-outline" size={24} color={tokens.colorText} />
      {sinLeer > 0 ? (
        <View style={{ position: "absolute", top: 4, right: 2, minWidth: 18, paddingHorizontal: 4, borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccent, alignItems: "center" }}>
          <Texto tamanio="xs" peso="bold" tono="sobreAcento" testID="campana-cantidad">{sinLeer > 9 ? "9+" : String(sinLeer)}</Texto>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function Inicio() {
  const { tokens } = useApariencia();
  const noLeidos = useNoLeidos();
  const sinLeer = useSinLeer();
  const { perfil, preferencias } = usePreferencias();
  const sesionNueva = useEmpezarSesion();
  const { entrenamientos, origen } = useProgreso();
  const desafios = useDesafios().datos;
  const desafio = desafios ? desafioDeInicio(desafios.desafios) : null;
  const logrosNuevos = logrosSinVer(useLogros().datos ?? []);
  const semana = useMemo(() => estaSemana(entrenamientos, new Date(), zonaDelTelefono()), [entrenamientos]);
  return (
    <Pantalla>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flex: 1 }}>
        <Texto tamanio="2xl" peso="bold">
          {perfil.nombre ? t("inicio.saludo", { nombre: perfil.nombre }) : t("inicio.saludoSinNombre")}
        </Texto>
        <Texto tamanio="sm" tono="muted">{fechaLarga()}</Texto>
        </View>
        <Campana sinLeer={sinLeer} />
      </View>
      {noLeidos && noLeidos.cantidad > 0 ? (
        <TarjetaComentarios
          cantidad={noLeidos.cantidad}
          autor={nombreDeAutor(noLeidos.ultimoAutorNombre, noLeidos.ultimoAutorApellido)}
          texto={noLeidos.ultimoTexto ?? ""}
        />
      ) : null}
      {logrosNuevos.length > 0 ? (
        <TarjetaLogroNuevo logros={logrosNuevos} onPress={() => router.push("/logros")} testID="tarjeta-logro" />
      ) : null}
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
      {desafio && desafios ? <TarjetaDesafioInicio d={desafio} hoy={desafios.hoy} unidad={preferencias.unidadPeso} /> : null}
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
