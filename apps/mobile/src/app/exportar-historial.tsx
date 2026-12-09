import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState } from "react";
import { View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, Chip, EstadoVacio, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { textoPendientes } from "@/componentes/DatosTitular";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useHistorialParaExportar } from "@/estado/exportar-historial";
import { usePreferencias } from "@/estado/preferencias";
import { t, type ClaveTexto } from "@/i18n/t";
import { compartirArchivo } from "@/lib/compartir-archivo";
import { archivoDeHistorial, resumenDeHistorial } from "@/lib/exportar-historial";
import { zonaDelTelefono } from "@/lib/progreso";
import { entero } from "@/lib/progreso-formato";
import { useApariencia } from "@/tema/apariencia";

const COLUMNAS = [
  "fecha",
  "entrenamiento",
  "ejercicio",
  "tipoEjercicio",
  "serie",
  "tipoSerie",
  "peso",
  "repeticiones",
  "duracion",
  "distancia",
  "rpe",
  "rir",
] as const;

/** Perfil → Exportar mi historial (C-19, mockup 2 a 8): un CSV con una fila por serie. */
export default function ExportarHistorial() {
  const { tokens } = useApariencia();
  const { nombre } = useCadenaDeLaApp();
  const { preferencias } = usePreferencias();
  const { estado, filas, pendientes, reintentar } = useHistorialParaExportar();
  const [preparando, setPreparando] = useState(false);
  const [falloArchivo, setFalloArchivo] = useState(false);
  const unidad = preferencias.unidadPeso;
  const resumen = resumenDeHistorial(filas);
  const listo = estado === "listo";
  const vacio = listo && filas.length === 0;
  const conError = estado === "error" || falloArchivo;

  const exportar = async () => {
    setFalloArchivo(false);
    setPreparando(true);
    try {
      await compartirArchivo(archivoDeHistorial(filas, { unidadPeso: unidad, zona: zonaDelTelefono(), ahora: new Date() }));
    } catch {
      setFalloArchivo(true);
    } finally {
      setPreparando(false);
    }
  };

  const columna = (c: (typeof COLUMNAS)[number]): string =>
    c === "peso" ? t(unidad === "lb" ? "exportarHistorial.columnas.pesoLb" : "exportarHistorial.columnas.pesoKg") : t(`exportarHistorial.columnas.${c}` satisfies ClaveTexto);

  const numero = (valor: number, singular: ClaveTexto, plural: ClaveTexto, testID: string) => (
    <Tarjeta style={{ flex: 1, padding: tokens.space3, backgroundColor: tokens.colorSurface2 }}>
      <Texto tamanio="2xl" peso="bold" testID={testID}>{entero.format(valor)}</Texto>
      <Texto tamanio="xs" tono="muted">{t(valor === 1 ? singular : plural)}</Texto>
    </Tarjeta>
  );

  return (
    <PantallaAcceso volver={t("exportarHistorial.volver")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("exportarHistorial.titulo")}</Texto>
      {estado === "sin_conexion" ? (
        <Aviso tono="advertencia" titulo={t("exportarHistorial.sinConexion")} texto={t("exportarHistorial.sinConexionTexto")} testID="aviso-sin-conexion" />
      ) : null}
      {conError ? (
        <Aviso tono="error" titulo={t("exportarHistorial.error")} texto={t("exportarHistorial.errorTexto")} testID="error-exportar" />
      ) : null}
      {listo && pendientes > 0 ? (
        <Aviso tono="advertencia" titulo={textoPendientes(pendientes)} texto={t("exportarHistorial.pendientesTexto")} testID="aviso-pendientes" />
      ) : null}

      {vacio ? (
        <EstadoVacio
          icono={<MaterialCommunityIcons name="dumbbell" size={28} color={tokens.brandAccentText} />}
          titulo={t("exportarHistorial.vacioTitulo")}
          texto={t("exportarHistorial.vacioTexto", { gimnasio: nombre })}
        />
      ) : (
        <Texto tono="muted">{t("exportarHistorial.intro", { gimnasio: nombre })}</Texto>
      )}

      {listo && !vacio ? (
        <>
          <View style={{ flexDirection: "row", gap: tokens.space2 }}>
            {numero(resumen.entrenamientos, "exportarHistorial.entrenamiento", "exportarHistorial.entrenamientos", "resumen-entrenamientos")}
            {numero(resumen.series, "exportarHistorial.serie", "exportarHistorial.series", "resumen-series")}
          </View>
          <View style={{ flexDirection: "row", gap: tokens.space2, alignItems: "center" }}>
            <MaterialCommunityIcons name="scale-balance" size={18} color={tokens.colorTextMuted} />
            <Texto tamanio="sm" tono="muted" style={{ flexShrink: 1 }} testID="unidad-peso">
              {t("exportarHistorial.unidad", { unidad: t(unidad === "lb" ? "unidades.lb" : "unidades.kg") })}
            </Texto>
          </View>
          {!conError ? (
            <>
              <Tarjeta style={{ padding: tokens.space4, gap: tokens.space3 }}>
                <Texto tamanio="xs" peso="semibold" tono="muted">{t("exportarHistorial.queTiene").toUpperCase()}</Texto>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }} testID="columnas">
                  {COLUMNAS.map((c) => (
                    <Chip key={c} texto={columna(c)} />
                  ))}
                </View>
              </Tarjeta>
              <Texto tamanio="xs" tono="muted">{t("exportarHistorial.nota")}</Texto>
            </>
          ) : null}
        </>
      ) : null}

      <View style={{ flex: 1 }} />
      {estado === "error" ? (
        <Boton etiqueta={t("exportarHistorial.reintentar")} grande onPress={reintentar} />
      ) : (
        <Boton
          etiqueta={falloArchivo ? t("exportarHistorial.reintentar") : t("exportarHistorial.exportar")}
          etiquetaCargando={t("exportarHistorial.preparando")}
          grande
          cargando={preparando || estado === "cargando"}
          disabled={!listo || vacio}
          onPress={() => void exportar()}
        />
      )}
      {estado === "sin_conexion" ? <Boton etiqueta={t("exportarHistorial.reintentar")} variante="secundario" onPress={reintentar} /> : null}
    </PantallaAcceso>
  );
}
