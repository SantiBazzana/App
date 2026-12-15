import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Aviso, CampoTexto, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { ConPie, useTextoGrande } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAlimentoPropio, useDarDeBaja, useGuardarAlimento } from "@/estado/propios";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import type { BorradorCodigo } from "@app/shared";
import { borradorACampos, leerBorrador } from "@/lib/codigo-barras";
import { formatoDecimal, formatoKcal, paramsDelMomento } from "@/lib/diario";
import { camposDeAlimento, camposVacios, validarAlimento, type AlimentoPropio, type CampoFormulario, type CamposAlimento } from "@/lib/propios";
import { useApariencia } from "@/tema/apariencia";

/**
 * Alimento propio (C-24, D1 y D5, mockup 4, 5 y 6): se carga por porción de referencia, como la
 * etiqueta; la app guarda los valores cada 100 g. Con `id` edita y permite dar de baja. Creado desde
 * Agregar (`desde=agregar`), al guardar abre su detalle para sumarlo a la comida.
 * C-45 (mockups 7 y 8): llegando de un escaneo trae el código fijo y, si Open Food Facts tenía algo,
 * el nombre, la marca y los valores que haya; lo que falta se marca.
 */

function Formulario({
  alimento,
  desde,
  fecha,
  momento,
  codigo,
  borrador,
}: {
  alimento: AlimentoPropio | null;
  desde: string | undefined;
  fecha: string;
  momento: string;
  codigo: string | null;
  borrador: BorradorCodigo | null;
}) {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  const conectado = useHayRed();
  const guardar = useGuardarAlimento();
  const baja = useDarDeBaja();
  const [campos, setCampos] = useState<CamposAlimento>(() => (alimento ? camposDeAlimento(alimento) : borrador ? borradorACampos(borrador) : camposVacios()));
  const [intentado, setIntentado] = useState(false);
  const [masDatos, setMasDatos] = useState(() => !!alimento && (alimento.fibra100g !== null || alimento.azucares100g !== null || alimento.sodioMg100g !== null));
  const [error, setError] = useState<string | null>(null);

  const v = validarAlimento(campos, alimento?.id, codigo ?? undefined);
  const faltan = new Set<string>(borrador?.faltan ?? []);
  // Los límites se ven al tipear (mockup 6); el resto de los errores, al tocar "Guardar".
  const errorDe = (c: CampoFormulario) => {
    const e = v.errores[c];
    if (e === undefined) return undefined;
    return intentado || e === " " ? e : undefined;
  };
  // Lo que Open Food Facts no trajo se marca hasta que se completa.
  const marcaFalta = (c: CampoFormulario) => (faltan.has(c) && !campos[c].trim() ? t("codigoBarras.falta") : undefined);
  const cambiar = (c: CampoFormulario) => (valor: string) => setCampos((x) => ({ ...x, [c]: valor }));

  const alGuardar = async () => {
    setIntentado(true);
    setError(null);
    if (!v.datos) return;
    const r = await guardar.mutateAsync(v.datos);
    if (!r.ok) {
      setError(r.mensaje);
      return;
    }
    if (desde === "agregar") router.replace({ pathname: "/nutricion/alimento", params: { fecha, momento, alimentoId: r.dato } });
    else volver("/nutricion/mis-alimentos");
  };

  const alDarDeBaja = async () => {
    if (!alimento) return;
    setError(null);
    const r = await baja.mutateAsync({ tipo: "alimento", id: alimento.id });
    if (r.ok) volver("/nutricion/mis-alimentos");
    else setError(r.mensaje);
  };

  const advertir = v.advertencia?.advertir === true;
  const valor = (c: CampoFormulario, etiqueta: string, extra: { unidad?: string; testID: string; teclado?: boolean }) => (
    <View style={{ flex: 1, minWidth: grande ? undefined : 0 }}>
      <CampoTexto
        etiqueta={etiqueta}
        value={campos[c]}
        onChangeText={cambiar(c)}
        keyboardType={extra.teclado === false ? "default" : "decimal-pad"}
        error={errorDe(c) ?? marcaFalta(c)}
        accesorio={extra.unidad ? <Texto tamanio="sm" tono="muted">{extra.unidad}</Texto> : undefined}
        testID={extra.testID}
      />
    </View>
  );
  const fila = { flexDirection: grande ? ("column" as const) : ("row" as const), gap: tokens.space2 };

  return (
    <ConPie
      pie={
        <>
          <Boton
            etiqueta={advertir ? t("propios.guardarIgual") : alimento ? t("propios.guardarCambios") : t("propios.guardar")}
            etiquetaCargando={t("propios.guardando")}
            cargando={guardar.isPending}
            grande
            disabled={!conectado || v.errorLimite !== null}
            onPress={() => void alGuardar()}
            testID="guardar-alimento"
          />
          {!conectado ? <Boton etiqueta={t("diario.reintentar")} variante="fantasma" onPress={() => void alGuardar()} testID="reintentar" /> : null}
          {alimento ? (
            <Boton etiqueta={t("propios.darDeBaja")} variante="peligro" disabled={!conectado || baja.isPending} onPress={() => void alDarDeBaja()} testID="dar-de-baja" />
          ) : null}
        </>
      }
    >
      {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("propios.sinConexionTexto")} testID="sin-conexion" /> : null}
      {error ? <Aviso tono="error" titulo={t("propios.errorGuardarTitulo")} texto={error} testID="error-guardar" /> : null}
      {codigo ? (
        <>
          <Aviso tono="info" texto={borrador && borrador.faltan.length > 0 ? t("codigoBarras.crearIncompleto") : t("codigoBarras.crearNoEncontrado")} testID="aviso-codigo" />
          <View accessible accessibilityLabel={`${t("codigoBarras.codigo")} ${codigo}`} style={{ gap: tokens.space1 }}>
            <Texto tamanio="sm" peso="medium">{t("codigoBarras.codigo")}</Texto>
            <Texto peso="semibold" testID="codigo-fijo">{codigo}</Texto>
          </View>
        </>
      ) : null}
      {valor("nombre", t("propios.nombre"), { testID: "campo-nombre", teclado: false })}
      <CampoTexto etiqueta={t("propios.marca")} value={campos.marca} onChangeText={cambiar("marca")} placeholder={t("propios.marcaPlaceholder")} error={errorDe("marca")} testID="campo-marca" />
      <EtiquetaSeccion>{t("propios.porcionReferencia")}</EtiquetaSeccion>
      <View style={fila}>
        {valor("porcionNombre", t("propios.porcionNombre"), { testID: "campo-porcion-nombre", teclado: false })}
        {valor("porcionGramos", t("propios.porcionPeso"), { unidad: "g", testID: "campo-porcion-gramos" })}
      </View>
      <EtiquetaSeccion>{t("propios.valoresPorcion")}</EtiquetaSeccion>
      <View style={fila}>
        {valor("kcal", t("propios.kcal"), { testID: "campo-kcal" })}
        {valor("proteinas", t("propios.proteinas"), { testID: "campo-proteinas" })}
        {valor("carbohidratos", t("propios.carbohidratos"), { testID: "campo-carbohidratos" })}
        {valor("grasas", t("propios.grasas"), { testID: "campo-grasas" })}
      </View>
      {v.errorLimite ? (
        <Texto tamanio="sm" peso="semibold" tono="peligro" testID="error-limite">{v.errorLimite}</Texto>
      ) : v.por100g ? (
        <Texto tamanio="xs" tono="muted" testID="equivalencia">
          {t("propios.equivalencia", {
            kcal: formatoKcal(v.por100g.kcal100g),
            p: formatoDecimal(v.por100g.proteinas100g),
            c: formatoDecimal(v.por100g.carbohidratos100g),
            g: formatoDecimal(v.por100g.grasas100g),
          })}
        </Texto>
      ) : null}
      {advertir && v.advertencia ? (
        <Aviso tono="advertencia" titulo={t("propios.avisoTitulo")} texto={t("propios.avisoTexto", { kcal: formatoKcal(Math.round(v.advertencia.kcalEsperadas)) })} testID="aviso-macros" />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: masDatos }}
        onPress={() => setMasDatos((m) => !m)}
        testID="mas-datos"
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: tokens.touchMin,
          paddingHorizontal: tokens.space4,
          borderWidth: 1,
          borderColor: tokens.colorBorder,
          borderRadius: tokens.radiusMd,
          backgroundColor: tokens.colorSurface,
        }}
      >
        <Texto tamanio="sm" peso="semibold">{t("propios.masDatos")}</Texto>
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1 }}>
          <Texto tamanio="xs" tono="muted">{t("propios.opcional")}</Texto>
          <MaterialCommunityIcons name={masDatos ? "chevron-up" : "chevron-down"} size={18} color={tokens.colorTextMuted} />
        </View>
      </Pressable>
      {masDatos ? (
        <View style={fila}>
          {valor("fibra", t("propios.fibra"), { testID: "campo-fibra" })}
          {valor("azucares", t("propios.azucares"), { testID: "campo-azucares" })}
          {valor("sodio", t("propios.sodio"), { testID: "campo-sodio" })}
        </View>
      ) : null}
    </ConPie>
  );
}

export default function AlimentoPropioPantalla() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ id?: string; desde?: string; fecha?: string; momento?: string; codigo?: string; borrador?: string }>();
  const { fecha, momento } = paramsDelMomento(params);
  const id = params.id ?? null;
  const alimento = useAlimentoPropio(id);

  let contenido;
  if (id && alimento.isPending) {
    contenido = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={tokens.brandAccent} />
      </View>
    );
  } else if (id && !alimento.data) {
    contenido = (
      <View style={{ padding: tokens.space4 }}>
        <Aviso tono="error" texto={t("propios.noDisponible")} testID="no-disponible" />
      </View>
    );
  } else {
    const borrador = leerBorrador(params.borrador);
    contenido = (
      <Formulario alimento={alimento.data ?? null} desde={params.desde} fecha={fecha} momento={momento} codigo={borrador?.codigo ?? params.codigo ?? null} borrador={borrador} />
    );
  }

  return (
    <PantallaEjercicios testID="pantalla-alimento-propio">
      <BarraNavegacion
        titulo={id ? t("propios.editarAlimento") : t("propios.nuevoAlimento")}
        izquierda={id ? undefined : <BotonIcono icono="close" etiqueta={t("propios.cerrar")} onPress={() => volver("/nutricion/mis-alimentos")} />}
        respaldo="/nutricion/mis-alimentos"
      />
      {contenido}
    </PantallaEjercicios>
  );
}
