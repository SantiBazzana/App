import { MaterialCommunityIcons } from "@expo/vector-icons";
import { etiquetas, MOMENTOS_COMIDA, type FechaISO, type MomentoComida } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { ChipOpcion, Hoja } from "@/componentes/Ejercicios";
import { OpcionMenu } from "@/componentes/Rutinas";
import { Texto } from "@/componentes/Texto";
import type { AvisoNutricion } from "@/estado/comidas-guardadas";
import { t } from "@/i18n/t";
import { listaDeNombres, NOMBRE_COMIDA_MAXIMO, textoItems, type ResultadoCopia } from "@/lib/comidas-guardadas";
import { formatoKcal, textoCantidad, type ItemDiario } from "@/lib/diario";
import { fechaDeIso, sumarDias } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";
import { SelectorDia } from "./Diario";

/** Guardar y copiar desde el diario, aviso del resultado y entrada al historial (C-53, mockup 3 y 5 a 11). */

const DIA_SEMANA = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric" });

/** "hoy", "ayer" o "lunes 7" (dentro de una frase). */
export function textoDiaEnFrase(fecha: FechaISO, hoy: FechaISO): string {
  if (fecha === hoy) return t("copiar.hoyMinuscula");
  if (fecha === sumarDias(hoy, -1)) return t("copiar.ayerMinuscula");
  return DIA_SEMANA.format(fechaDeIso(fecha));
}

/** "de hoy", "de ayer", "del lunes 7" (origen) o "a hoy", "a ayer", "al lunes 7" (destino). */
export function diaConPreposicion(fecha: FechaISO, hoy: FechaISO, preposicion: "de" | "a"): string {
  const de = preposicion === "de";
  if (fecha === hoy) return t(de ? "copiar.deHoy" : "copiar.aHoy");
  if (fecha === sumarDias(hoy, -1)) return t(de ? "copiar.deAyer" : "copiar.aAyer");
  return t(de ? "copiar.delDia" : "copiar.alDia", { dia: DIA_SEMANA.format(fechaDeIso(fecha)) });
}

const momentoEnFrase = (m: MomentoComida) => etiquetas.momentoComida[m];

/** Aviso del resultado de cargar o copiar: lo agregado y, si hubo, lo que ya no está disponible. */
export function avisoDeCopia(r: ResultadoCopia, texto: string, carga: boolean): AvisoNutricion {
  const n = r.omitidos.length;
  const detalle =
    n === 0
      ? null
      : t(carga ? (n === 1 ? "comidasGuardadas.omitidos" : "comidasGuardadas.omitidosVarios") : n === 1 ? "copiar.omitidos" : "copiar.omitidosVarios", {
          nombres: listaDeNombres(r.omitidos),
        });
  return { texto: r.agregados === 0 ? t("copiar.nadaCopiado") : texto, detalle };
}

/** Menú "⋯" de un momento con ítems (mockup 6). */
export function HojaMomento({
  momento,
  dia,
  onCopiar,
  onGuardar,
  onCerrar,
}: {
  momento: MomentoComida | null;
  dia: string;
  onCopiar: () => void;
  onGuardar: () => void;
  onCerrar: () => void;
}) {
  return (
    <Hoja
      visible={momento !== null}
      onCerrar={onCerrar}
      titulo={momento ? t("copiar.menuTitulo", { momento: etiquetas.momentoComida[momento], dia }) : undefined}
      testID="menu-momento"
      pie={<Boton etiqueta={t("comidasGuardadas.cancelar")} variante="secundario" onPress={onCerrar} />}
    >
      <OpcionMenu icono="content-copy" texto={t("copiar.copiarA")} onPress={onCopiar} testID="opcion-copiar" />
      <OpcionMenu icono="bookmark-outline" texto={t("copiar.guardarComo")} onPress={onGuardar} testID="opcion-guardar" />
    </Hoja>
  );
}

export type OrigenCopia = { tipo: "comida"; momento: MomentoComida } | { tipo: "dia" };

/** Copiar una comida (día y momento) o un día entero (solo el día), mockup 7 y 8. */
export function HojaCopiar({
  origen,
  fecha,
  hoy,
  items,
  conectado,
  cargando,
  error,
  onCopiar,
  onCerrar,
}: {
  origen: OrigenCopia | null;
  fecha: FechaISO;
  hoy: FechaISO;
  /** Ítems que se copian (los del momento o los del día). */
  items: readonly ItemDiario[];
  conectado: boolean;
  cargando: boolean;
  error: string | null;
  onCopiar: (destino: { fecha: FechaISO; momento: MomentoComida | null }) => void;
  onCerrar: () => void;
}) {
  const { tokens } = useApariencia();
  const [eleccion, setEleccion] = useState<{ origen: OrigenCopia | null; dia: "hoy" | "ayer" | "otro"; otra: FechaISO; momento: MomentoComida | null }>({
    origen: null,
    dia: "hoy",
    otra: hoy,
    momento: null,
  });
  // Al abrirse vuelve a lo de siempre: hoy y el mismo momento (ajuste durante el render).
  if (origen !== eleccion.origen) setEleccion({ origen, dia: "hoy", otra: sumarDias(hoy, -1), momento: origen?.tipo === "comida" ? origen.momento : null });

  const destino = eleccion.dia === "hoy" ? hoy : eleccion.dia === "ayer" ? sumarDias(hoy, -1) : eleccion.otra;
  const kcal = items.reduce((s, i) => s + i.kcal, 0);
  const diaOrigen = diaConPreposicion(fecha, hoy, "de");
  const momentos = MOMENTOS_COMIDA.filter((m) => items.some((i) => i.momento === m));

  let titulo = "";
  let resumen = "";
  let accion = "";
  if (origen?.tipo === "comida") {
    titulo = t("copiar.tituloComida", { momento: momentoEnFrase(origen.momento), dia: diaOrigen });
    resumen = t("copiar.resumenComida", { items: textoItems(items.length), kcal: formatoKcal(kcal) });
    accion = t("copiar.copiarAlMomento", { momento: momentoEnFrase(eleccion.momento ?? origen.momento), dia: diaConPreposicion(destino, hoy, "de") });
  } else if (origen) {
    titulo = t("copiar.tituloDia", { dia: diaOrigen });
    resumen = t("copiar.resumenDia", {
      momentos: listaDeNombres(momentos.map((m) => etiquetas.momentoComida[m])).replaceAll('"', ""),
      items: textoItems(items.length),
      kcal: formatoKcal(kcal),
    });
    accion = t("copiar.copiarAlDia", { dia: diaConPreposicion(destino, hoy, "a") });
  }

  return (
    <Hoja
      visible={origen !== null}
      onCerrar={onCerrar}
      titulo={titulo}
      testID="hoja-copiar"
      pie={
        <View style={{ gap: tokens.space2 }}>
          {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} /> : null}
          {error ? <Aviso tono="error" texto={error} testID="error-copiar" /> : null}
          <Boton
            etiqueta={accion}
            grande
            cargando={cargando}
            etiquetaCargando={t("copiar.copiando")}
            disabled={!conectado}
            onPress={() => onCopiar({ fecha: destino, momento: origen?.tipo === "comida" ? (eleccion.momento ?? origen.momento) : null })}
            testID="confirmar-copia"
          />
          <Boton etiqueta={t("comidasGuardadas.cancelar")} variante="fantasma" onPress={onCerrar} />
        </View>
      }
    >
      <Texto tamanio="sm" tono="muted">{resumen}</Texto>
      <Texto tamanio="sm" peso="semibold">{t("copiar.queDia")}</Texto>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
        <ChipOpcion texto={t("copiar.hoy")} elegido={eleccion.dia === "hoy"} onPress={() => setEleccion({ ...eleccion, dia: "hoy" })} />
        {origen?.tipo === "comida" ? (
          <ChipOpcion texto={t("copiar.ayer")} elegido={eleccion.dia === "ayer"} onPress={() => setEleccion({ ...eleccion, dia: "ayer" })} />
        ) : null}
        <ChipOpcion texto={t("copiar.otroDia")} elegido={eleccion.dia === "otro"} onPress={() => setEleccion({ ...eleccion, dia: "otro" })} />
      </View>
      {eleccion.dia === "otro" ? <SelectorDia fecha={eleccion.otra} hoy={hoy} onCambio={(f) => setEleccion({ ...eleccion, otra: f })} /> : null}
      {origen?.tipo === "comida" ? (
        <>
          <Texto tamanio="sm" peso="semibold">{t("copiar.queMomento")}</Texto>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
            {MOMENTOS_COMIDA.map((m) => (
              <ChipOpcion
                key={m}
                texto={etiquetas.momentoComida[m]}
                elegido={(eleccion.momento ?? origen.momento) === m}
                onPress={() => setEleccion({ ...eleccion, momento: m })}
              />
            ))}
          </View>
        </>
      ) : null}
      <Texto tamanio="xs" tono="muted">{t("copiar.valoresActuales")}</Texto>
    </Hoja>
  );
}

/** Guardar los ítems de un momento como comida, con un nombre (mockup 9). */
export function HojaGuardarComida({
  momento,
  items,
  conectado,
  cargando,
  error,
  onGuardar,
  onCerrar,
}: {
  momento: MomentoComida | null;
  items: readonly ItemDiario[];
  conectado: boolean;
  cargando: boolean;
  error: string | null;
  onGuardar: (nombre: string) => void;
  onCerrar: () => void;
}) {
  const { tokens } = useApariencia();
  const [nombre, setNombre] = useState({ momento: null as MomentoComida | null, valor: "" });
  if (momento !== nombre.momento) {
    setNombre({ momento, valor: momento ? t("comidasGuardadas.nombreSugerido", { momento: etiquetas.momentoComida[momento] }) : "" });
  }
  const limpio = nombre.valor.trim();
  const valido = limpio.length > 0 && limpio.length <= NOMBRE_COMIDA_MAXIMO;
  return (
    <Hoja
      visible={momento !== null}
      onCerrar={onCerrar}
      titulo={t("comidasGuardadas.guardarTitulo")}
      testID="hoja-guardar-comida"
      pie={
        <View style={{ gap: tokens.space2 }}>
          {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} /> : null}
          {error ? <Aviso tono="error" texto={error} testID="error-guardar-comida" /> : null}
          <Boton
            etiqueta={t("comidasGuardadas.guardar")}
            grande
            cargando={cargando}
            etiquetaCargando={t("comidasGuardadas.guardando")}
            disabled={!conectado || !valido}
            onPress={() => onGuardar(limpio)}
            testID="confirmar-guardar-comida"
          />
          <Boton etiqueta={t("comidasGuardadas.cancelar")} variante="fantasma" onPress={onCerrar} />
        </View>
      }
    >
      <CampoTexto
        etiqueta={t("comidasGuardadas.nombre")}
        value={nombre.valor}
        onChangeText={(valor) => setNombre({ ...nombre, valor })}
        maxLength={NOMBRE_COMIDA_MAXIMO}
        ayuda={t("comidasGuardadas.ayudaNombre")}
        testID="nombre-comida"
      />
      <Texto tamanio="xs" peso="semibold" tono="subtle" mayusculas>{t("comidasGuardadas.queSeGuarda")}</Texto>
      <View style={{ borderWidth: 1, borderColor: tokens.colorBorder, borderRadius: tokens.radiusLg, overflow: "hidden" }}>
        {items.map((i, n) => (
          <View
            key={i.id}
            style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchMin, paddingVertical: tokens.space2, paddingHorizontal: tokens.space4, borderTopWidth: n ? 1 : 0, borderTopColor: tokens.colorBorder }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Texto tamanio="sm" peso="semibold" numberOfLines={1}>{i.nombre}</Texto>
              <Texto tamanio="xs" tono="muted">{textoCantidad(i)}</Texto>
            </View>
            <Texto tamanio="sm" peso="bold">{formatoKcal(i.kcal)}</Texto>
          </View>
        ))}
      </View>
      <Texto tamanio="sm" tono="muted">{t("comidasGuardadas.despues")}</Texto>
    </Hoja>
  );
}

/** Aviso flotante del resultado, con "Listo" (mockup 3 y 10). */
export function AvisoResultado({ aviso, onListo }: { aviso: AvisoNutricion; onListo: () => void }) {
  const { tokens } = useApariencia();
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID="aviso-nutricion"
      style={{
        position: "absolute",
        left: tokens.space4,
        right: tokens.space4,
        bottom: tokens.space3,
        flexDirection: "row",
        alignItems: aviso.detalle ? "flex-start" : "center",
        gap: tokens.space3,
        paddingVertical: tokens.space2,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusMd,
        backgroundColor: tokens.colorText,
      }}
    >
      <View style={{ flex: 1, paddingVertical: tokens.space1 }}>
        <Texto tamanio="sm" style={{ color: tokens.colorBg }} testID="aviso-nutricion-texto">{aviso.texto}</Texto>
        {aviso.detalle ? (
          <Texto tamanio="xs" style={{ color: tokens.colorBg, opacity: 0.85 }} testID="aviso-nutricion-detalle">{aviso.detalle}</Texto>
        ) : null}
      </View>
      <Pressable accessibilityRole="button" onPress={onListo} testID="aviso-nutricion-listo" style={{ minHeight: tokens.touchMin, justifyContent: "center" }}>
        <Texto tamanio="sm" peso="bold" style={{ color: tokens.brandAccent }}>{t("copiar.listo")}</Texto>
      </Pressable>
    </View>
  );
}

/** "Copiar este día", debajo del selector de día (mockup 5). */
export function EnlaceCopiarDia({ onPress, deshabilitado }: { onPress: () => void; deshabilitado: boolean }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("copiar.copiarDia")}
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      testID="copiar-dia"
      style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1, minHeight: tokens.touchMin, alignSelf: "center", opacity: deshabilitado ? 0.45 : 1 }}
    >
      <MaterialCommunityIcons name="content-copy" size={16} color={tokens.brandAccentText} />
      <Texto tamanio="sm" peso="semibold" tono="acento">{t("copiar.copiarDia")}</Texto>
    </Pressable>
  );
}

/** Entrada al historial, al final del diario (mockup 11). */
export function AccesoHistorial() {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t("historialNutricion.acceso")}, ${t("historialNutricion.accesoDetalle")}`}
      onPress={() => router.push("/nutricion/historial")}
      testID="ir-historial"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary,
        padding: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderWidth: 1,
        borderColor: tokens.colorBorder,
        borderRadius: tokens.radiusLg,
        backgroundColor: tokens.colorSurface,
      }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: tokens.brandAccentSoft }}>
        <MaterialCommunityIcons name="chart-bar" size={20} color={tokens.brandAccentText} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto peso="semibold">{t("historialNutricion.acceso")}</Texto>
        <Texto tamanio="xs" tono="muted">{t("historialNutricion.accesoDetalle")}</Texto>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.colorTextSubtle} />
    </Pressable>
  );
}
