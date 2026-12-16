import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EscanerQr } from "@/componentes/EscanerQr";
import { PantallaDeEstado } from "@/componentes/PantallaDeEstado";
import { Texto } from "@/componentes/Texto";
import { useContextoEjercicios } from "@/estado/ejercicios";
import { t } from "@/i18n/t";
import { normalizarCodigoBarras } from "@app/shared";
import { buscarPorCodigo, textoBorrador } from "@/lib/codigo-barras";
import { paramsDelMomento } from "@/lib/diario";
import { useApariencia } from "@/tema/apariencia";

/**
 * Escanear el código de barras de un producto (C-45, design D2 y D8, mockups 2 a 5 y 9). La cámara lee
 * EAN-13, EAN-8 y UPC; sin permiso, o a mano, se escribe el código. Con el producto, abre su detalle;
 * si falta algo o no está, abre «Crear alimento» con el código ya puesto.
 */

type Fase = { tipo: "camara" } | { tipo: "escribir"; invalido: boolean } | { tipo: "buscando"; codigo: string } | { tipo: "error"; codigo: string; leido: string };

const TIPOS_PRODUCTO = ["ean13", "ean8", "upc_a", "upc_e"] as const;

const TITULO_ERROR: Record<string, string> = {
  CODIGO_INVALIDO: "codigoBarras.errorTituloInvalido",
  DEMASIADAS_CONSULTAS: "codigoBarras.errorTituloTope",
  NO_DISPONIBLE: "codigoBarras.errorTituloCaido",
  SIN_CONEXION: "codigoBarras.errorTituloSinConexion",
  SIN_PERMISO: "codigoBarras.errorTituloPermiso",
};

function ErrorEscaneo({
  codigo,
  alReintentar,
  alBuscarPorNombre,
  alCargarAMano,
}: {
  codigo: string;
  alReintentar: () => void;
  alBuscarPorNombre: () => void;
  /** Con Open Food Facts caído, cargar el producto a mano con el código ya puesto. */
  alCargarAMano?: () => void;
}) {
  const { tokens } = useApariencia();
  const titulo = TITULO_ERROR[codigo];
  const texto = codigo === "NO_DISPONIBLE" ? t("codigoBarras.caidoTexto") : t(`codigoBarras.error.${(codigo in TITULO_ERROR ? codigo : "ERROR") as "ERROR"}`);
  return (
    <PantallaDeEstado
      acento={false}
      icono={<MaterialCommunityIcons name="barcode-off" size={36} color={tokens.colorTextMuted} />}
      titulo={titulo ? t(titulo as "codigoBarras.errorTituloTope") : t("codigoBarras.errorTituloGenerico")}
      texto={texto}
      testID="error-escaneo"
    >
      <Boton etiqueta={t("codigoBarras.volverAEscanear")} grande onPress={alReintentar} testID="volver-a-escanear" />
      {alCargarAMano ? <Boton etiqueta={t("codigoBarras.cargarAMano")} variante="secundario" onPress={alCargarAMano} testID="cargar-a-mano" /> : null}
      <Boton etiqueta={t("codigoBarras.buscarPorNombre")} variante="fantasma" onPress={alBuscarPorNombre} testID="buscar-por-nombre" />
    </PantallaDeEstado>
  );
}

export default function Escanear() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ fecha?: string; momento?: string }>();
  const { fecha, momento } = paramsDelMomento(params);
  const { gimnasioId } = useContextoEjercicios();
  const [fase, setFase] = useState<Fase>({ tipo: "camara" });
  const [texto, setTexto] = useState("");
  // Cancelar mientras busca: la respuesta que llegue después se ignora.
  const pedido = useRef(0);
  useEffect(() => () => void (pedido.current += 1), []);

  const aAgregar = () => router.replace({ pathname: "/nutricion/agregar", params: { fecha, momento } });

  const buscar = async (codigoLeido: string) => {
    if (!gimnasioId) return;
    const mio = (pedido.current += 1);
    setFase({ tipo: "buscando", codigo: codigoLeido.trim() });
    const r = await buscarPorCodigo(gimnasioId, codigoLeido);
    if (mio !== pedido.current) return;
    if (!r.ok) {
      setFase(r.codigo === "CODIGO_INVALIDO" ? { tipo: "escribir", invalido: true } : { tipo: "error", codigo: r.codigo, leido: codigoLeido });
      return;
    }
    const d = r.dato;
    if (d.tipo === "encontrado") {
      router.replace({ pathname: "/nutricion/alimento", params: { fecha, momento, alimentoId: d.alimentoId } });
    } else if (d.tipo === "borrador") {
      router.replace({
        pathname: "/nutricion/alimento-propio",
        params: { fecha, momento, desde: "agregar", codigo: d.borrador.codigo, motivo: d.motivo, borrador: textoBorrador(d.borrador) },
      });
    } else {
      setFase({ tipo: "error", codigo: "NO_DISPONIBLE", leido: codigoLeido });
    }
  };

  const textosEscaner = {
    sinCamaraTitulo: t("codigoBarras.sinCamaraTitulo"),
    sinCamaraTexto: t("codigoBarras.sinCamaraTexto"),
    escribirCodigo: t("codigoBarras.escribirCodigo"),
    abrirConfiguracion: t("codigoBarras.abrirConfiguracion"),
    linterna: t("codigoBarras.linterna"),
  };

  if (fase.tipo === "camara") {
    return (
      <EscanerQr
        tipos={[...TIPOS_PRODUCTO]}
        textos={textosEscaner}
        apunta={t("codigoBarras.apunta")}
        alLeer={(codigo) => void buscar(codigo)}
        alCancelar={() => setFase({ tipo: "escribir", invalido: false })}
        alVolver={() => (router.canGoBack() ? router.back() : aAgregar())}
      />
    );
  }

  if (fase.tipo === "buscando") {
    return (
      <PantallaDeEstado
        acento
        icono={<MaterialCommunityIcons name="barcode-scan" size={36} color={tokens.brandAccent} />}
        titulo={t("codigoBarras.buscando")}
        texto={
          <>
            <Texto peso="semibold" centrado>{fase.codigo}</Texto>
            <Texto tamanio="sm" tono="muted" centrado>{t("codigoBarras.buscandoTexto")}</Texto>
          </>
        }
        testID="buscando-producto"
      >
        <Boton
          etiqueta={t("codigoBarras.cancelar")}
          variante="fantasma"
          onPress={() => {
            pedido.current += 1;
            setFase({ tipo: "camara" });
            }}
          testID="cancelar-busqueda"
        />
      </PantallaDeEstado>
    );
  }

  if (fase.tipo === "error") {
    return (
      <ErrorEscaneo
        codigo={fase.codigo}
        alReintentar={() => setFase({ tipo: "camara" })}
        alBuscarPorNombre={aAgregar}
        alCargarAMano={
          fase.codigo === "NO_DISPONIBLE"
            ? () => router.replace({ pathname: "/nutricion/alimento-propio", params: { fecha, momento, desde: "agregar", codigo: normalizarCodigoBarras(fase.leido) ?? fase.leido } })
            : undefined
        }
      />
    );
  }

  return (
    <PantallaEjercicios testID="pantalla-escribir-codigo">
      <BarraNavegacion
        titulo={t("codigoBarras.escribiTitulo")}
        izquierda={<BotonIcono icono="chevron-left" etiqueta={t("codigoBarras.volverAEscanear")} onPress={() => setFase({ tipo: "camara" })} />}
        respaldo="/nutricion/agregar"
      />
      <View style={{ padding: tokens.space4, gap: tokens.space4 }}>
        <Texto tono="muted">{t("codigoBarras.escribiTexto")}</Texto>
        <CampoTexto
          etiqueta={t("codigoBarras.campoCodigo")}
          value={texto}
          onChangeText={(v) => {
            setTexto(v.replace(/[^0-9]/g, "").slice(0, 14));
            if (fase.invalido) setFase({ tipo: "escribir", invalido: false });
          }}
          keyboardType="number-pad"
          error={fase.invalido ? t("codigoBarras.codigoInvalidoInline") : undefined}
          testID="campo-codigo"
        />
        {fase.invalido ? <Aviso tono="error" texto={t("codigoBarras.codigoInvalidoInline")} testID="codigo-invalido" /> : null}
        <Boton etiqueta={t("codigoBarras.buscar")} grande disabled={texto.length < 8} onPress={() => void buscar(texto)} testID="buscar-codigo" />
        <Boton etiqueta={t("codigoBarras.volverAEscanear")} variante="fantasma" onPress={() => setFase({ tipo: "camara" })} testID="escanear-de-nuevo" />
      </View>
    </PantallaEjercicios>
  );
}

