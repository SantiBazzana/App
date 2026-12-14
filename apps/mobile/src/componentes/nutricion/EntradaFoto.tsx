import { textoDeConsentimiento, type FechaISO, type MomentoComida } from "@app/shared";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Hoja } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useConsentimientos } from "@/estado/consentimientos";
import { useAccesoIa } from "@/estado/foto-plato";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import type { FotoElegida } from "@/lib/foto-plato";
import { useApariencia } from "@/tema/apariencia";

/** "Foto del plato" en Agregar (C-29, mockup 1, 2, 3 y 14): cuota, consentimiento y de dónde sale la foto. */

export type OrigenFoto = "camara" | "galeria";

export type FotoPedida = { permiso: false } | { permiso: true; foto: FotoElegida | null };

export async function pedirFoto(origen: OrigenFoto): Promise<FotoPedida> {
  const permiso =
    origen === "camara" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permiso.granted) return { permiso: false };
  // La compresión para la IA la hace lib/foto-plato antes de subir.
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
  const r = origen === "camara" ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
  const asset = r.canceled ? null : r.assets[0];
  return { permiso: true, foto: asset ? { uri: asset.uri, width: asset.width, height: asset.height } : null };
}

type Paso = "consentimiento" | "elegir" | "limite" | null;

export function EntradaFoto({
  fecha,
  momento,
  abrirAlEntrar = false,
  onBuscar,
}: {
  fecha: FechaISO;
  momento: MomentoComida;
  /** "Sacar otra" vuelve acá y abre directo las opciones. */
  abrirAlEntrar?: boolean;
  onBuscar: () => void;
}) {
  const { tokens } = useApariencia();
  const conectado = useHayRed();
  const acceso = useAccesoIa();
  const { vigente, otorgar } = useConsentimientos();
  const [paso, setPaso] = useState<Paso>(null);
  const [sinPermiso, setSinPermiso] = useState<OrigenFoto | null>(null);
  const [aceptando, setAceptando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abierto = useRef(false);

  const datos = acceso.data;
  const cerrar = () => {
    setPaso(null);
    setSinPermiso(null);
    setError(null);
  };

  const abrir = () => {
    if (!datos) return;
    if (datos.restantes === 0) setPaso("limite");
    else if (!vigente("fotos_ia")) setPaso("consentimiento");
    else setPaso("elegir");
  };

  useEffect(() => {
    if (abrirAlEntrar && datos?.habilitada && !abierto.current) {
      abierto.current = true;
      abrir();
    }
  });

  if (!datos?.habilitada) return null;

  const aceptar = async () => {
    setAceptando(true);
    setError(null);
    const r = await otorgar(["fotos_ia"]);
    setAceptando(false);
    if (r.ok) setPaso("elegir");
    else setError(r.mensaje);
  };

  const elegir = async (origen: OrigenFoto) => {
    setSinPermiso(null);
    const r = await pedirFoto(origen);
    if (!r.permiso) {
      setSinPermiso(origen);
      return;
    }
    if (!r.foto) return;
    cerrar();
    router.push({
      pathname: "/nutricion/foto",
      params: { fecha, momento, origen, uri: r.foto.uri, ancho: String(r.foto.width), alto: String(r.foto.height) },
    });
  };

  const { restantes, tope } = datos;
  const consentimiento = textoDeConsentimiento("fotos_ia");

  return (
    <View style={{ gap: tokens.space1 }}>
      <Boton etiqueta={t("fotoPlato.boton")} icono="camera-outline" grande disabled={!conectado} onPress={abrir} testID="foto-plato" />
      <Texto tamanio="xs" tono="muted" centrado testID="cuota-ia">
        {restantes === 1 ? t("fotoPlato.quedanUno") : t("fotoPlato.quedan", { n: restantes })}
      </Texto>

      <Hoja
        visible={paso === "consentimiento"}
        onCerrar={cerrar}
        titulo={t("fotoPlato.consentimientoTitulo")}
        testID="consentimiento-fotos"
        pie={
          <View style={{ gap: tokens.space2 }}>
            <Boton
              etiqueta={t("fotoPlato.aceptar")}
              etiquetaCargando={t("fotoPlato.aceptando")}
              cargando={aceptando}
              grande
              onPress={() => void aceptar()}
              testID="aceptar-fotos"
            />
            <Boton etiqueta={t("fotoPlato.ahoraNo")} variante="fantasma" onPress={cerrar} testID="ahora-no" />
          </View>
        }
      >
        {error ? <Aviso tono="error" texto={error} /> : null}
        <Texto tamanio="sm">{[consentimiento.resumen, ...consentimiento.detalle].join(" ")}</Texto>
        <Texto tamanio="xs" tono="muted">{t("fotoPlato.consentimientoDesactivar")}</Texto>
      </Hoja>

      <Hoja
        visible={paso === "elegir"}
        onCerrar={cerrar}
        titulo={t("fotoPlato.boton")}
        testID="elegir-foto"
        pie={<Boton etiqueta={t("fotoPlato.cancelar")} variante="fantasma" onPress={cerrar} />}
      >
        {sinPermiso ? (
          <>
            <Aviso
              tono="advertencia"
              titulo={t(sinPermiso === "camara" ? "fotoPlato.sinCamaraTitulo" : "fotoPlato.sinFotosTitulo")}
              texto={t(sinPermiso === "camara" ? "fotoPlato.sinCamaraTexto" : "fotoPlato.sinFotosTexto")}
              testID="sin-permiso"
            />
            <Boton etiqueta={t("fotoPlato.abrirAjustes")} variante="fantasma" onPress={() => void Linking.openSettings()} />
          </>
        ) : null}
        <Boton etiqueta={t("fotoPlato.sacar")} onPress={() => void elegir("camara")} testID="sacar-foto" />
        <Boton etiqueta={t("fotoPlato.elegir")} variante="secundario" onPress={() => void elegir("galeria")} testID="elegir-de-fotos" />
      </Hoja>

      <Hoja
        visible={paso === "limite"}
        onCerrar={cerrar}
        titulo={t("fotoPlato.limiteTitulo")}
        testID="limite-ia"
        pie={
          <View style={{ gap: tokens.space2 }}>
            <Boton
              etiqueta={t("fotoPlato.buscarAlimento")}
              onPress={() => {
                cerrar();
                onBuscar();
              }}
              testID="limite-buscar"
            />
            <Boton
              etiqueta={t("fotoPlato.cargaRapida")}
              variante="secundario"
              onPress={() => {
                cerrar();
                router.push({ pathname: "/nutricion/carga-rapida", params: { fecha, momento } });
              }}
              testID="limite-carga-rapida"
            />
          </View>
        }
      >
        <Texto tamanio="sm">{t("fotoPlato.limiteTexto", { n: tope })}</Texto>
      </Hoja>
    </View>
  );
}
