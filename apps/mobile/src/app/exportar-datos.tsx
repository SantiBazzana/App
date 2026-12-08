import type { RespuestaExportarDatos } from "@app/shared";
import { useState } from "react";
import { Linking, Share } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { ListaQueIncluye, textoPendientes, usePendientesSinSincronizar } from "@/componentes/DatosTitular";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { exportarMisDatos, mensajeDeErrorTitular, type ErrorTitular } from "@/lib/datos-titular";

/** Perfil → Privacidad → Exportar mis datos (C-25, mockup 2 a 5 y 13). */
export default function ExportarDatos() {
  const { nombre, cadena } = useCadenaDeLaApp();
  const conectado = useHayRed();
  const pendientes = usePendientesSinSincronizar();
  const [preparando, setPreparando] = useState(false);
  const [error, setError] = useState<ErrorTitular | null>(null);
  const [archivo, setArchivo] = useState<RespuestaExportarDatos | null>(null);

  const preparar = async () => {
    if (!cadena) return;
    setError(null);
    setPreparando(true);
    const r = await exportarMisDatos(cadena.id);
    setPreparando(false);
    if (r.ok) setArchivo(r.datos);
    else setError(r.codigo);
  };

  if (archivo) {
    return (
      <PantallaAcceso volver={t("datosTitular.volverPrivacidad")}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("datosTitular.listoTitulo")}</Texto>
        <Texto tono="muted" testID="nombre-archivo">{archivo.nombreArchivo}</Texto>
        <Aviso tono="advertencia" texto={t("datosTitular.vence")} testID="aviso-vencimiento" />
        <Boton
          etiqueta={t("datosTitular.compartir")}
          grande
          onPress={() => void Share.share({ url: archivo.url, message: archivo.url, title: archivo.nombreArchivo })}
        />
        <Boton etiqueta={t("datosTitular.abrirNavegador")} variante="secundario" onPress={() => void Linking.openURL(archivo.url)} />
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso volver={t("datosTitular.volverPrivacidad")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("datosTitular.exportar")}</Texto>
      {!conectado ? (
        <Aviso tono="advertencia" titulo={t("datosTitular.sinConexion")} texto={t("datosTitular.sinConexionTexto")} testID="aviso-sin-conexion" />
      ) : null}
      {error ? <Aviso tono="error" texto={mensajeDeErrorTitular(error)} testID="error-exportar" /> : null}
      {pendientes > 0 ? (
        <Aviso tono="advertencia" titulo={textoPendientes(pendientes)} texto={t("datosTitular.pendientesExportar")} testID="aviso-pendientes" />
      ) : null}
      <Texto tono="muted">{t("datosTitular.exportarIntro", { gimnasio: nombre })}</Texto>
      <EtiquetaSeccion>{t("datosTitular.queIncluye")}</EtiquetaSeccion>
      <ListaQueIncluye />
      <Texto tamanio="xs" tono="muted">{t("datosTitular.formatoJson")}</Texto>
      <Boton
        etiqueta={pendientes > 0 ? t("datosTitular.prepararIgual") : t("datosTitular.preparar")}
        etiquetaCargando={t("datosTitular.preparando")}
        grande
        cargando={preparando}
        disabled={!conectado || !cadena}
        onPress={() => void preparar()}
      />
    </PantallaAcceso>
  );
}
