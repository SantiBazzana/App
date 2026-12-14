import { MaterialCommunityIcons } from "@expo/vector-icons";
import { edicionComidaSchema, etiquetas, NOTA_COMIDA_MAXIMO, type EdicionComida } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Aviso, CampoTexto, EtiquetaSeccion, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, EstadoCentrado, Hoja, PantallaEjercicios } from "@/componentes/Ejercicios";
import { ConNutricion, FotoComida } from "@/componentes/nutricion/Galeria";
import { Lista } from "@/componentes/nutricion/Lista";
import { Texto } from "@/componentes/Texto";
import { useBorrarFoto, useComida, useGuardarHoraYNota, useUrlsDeFotos } from "@/estado/galeria-comidas";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal, textoCantidad } from "@/lib/diario";
import { fechaDeIso, fechaLarga } from "@/lib/fecha";
import { enmascararHora, type ComidaGaleria } from "@/lib/galeria-comidas";
import { useApariencia } from "@/tema/apariencia";

export default function DetalleComida() {
  return (
    <ConNutricion>
      <Detalle />
    </ConNutricion>
  );
}

const aLaGaleria = () => router.dismissTo("/nutricion/mis-comidas");

/** Foto, totales, hora, nota y alimentos de una comida (C-30, mockup 5 a 8 y 12). */
function Detalle() {
  const { tokens } = useApariencia();
  const conectado = useHayRed();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const consulta = useComida(id ?? null);
  const comida = consulta.data;
  const { urls, renovar } = useUrlsDeFotos(comida ? [[comida]] : []);
  const borrar = useBorrarFoto();
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState<string | null>(null);

  if (!comida) {
    return (
      <PantallaEjercicios testID="pantalla-comida">
        <BarraNavegacion respaldo="/nutricion/mis-comidas" />
        {comida === null ? (
          <EstadoCentrado icono="food-off-outline" titulo={t("misComidas.noEstaTitulo")} texto={t("misComidas.noEstaTexto")} testID="comida-no-esta">
            <Boton etiqueta={t("misComidas.volver")} grande onPress={aLaGaleria} testID="volver-galeria" />
          </EstadoCentrado>
        ) : consulta.error || !conectado ? (
          <EstadoCentrado
            icono={conectado ? "alert-circle-outline" : "wifi-off"}
            titulo={t(conectado ? "misComidas.errorTitulo" : "misComidas.sinConexion")}
            texto={t(conectado ? "misComidas.errorTexto" : "misComidas.sinConexionTexto")}
            testID="comida-error"
          >
            <Boton etiqueta={t("misComidas.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
          </EstadoCentrado>
        ) : (
          <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("misComidas.cargando")} />
        )}
      </PantallaEjercicios>
    );
  }

  const momento = etiquetas.momentoComida[comida.momento];
  const { totales, foto } = comida;

  const confirmarBorrado = async () => {
    if (!foto) return;
    setErrorBorrado(null);
    const r = await borrar.mutateAsync(foto);
    if (r.ok) setConfirmando(false);
    else setErrorBorrado(r.mensaje);
  };

  return (
    <PantallaEjercicios testID="pantalla-comida">
      <BarraNavegacion titulo={momento} respaldo="/nutricion/mis-comidas" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space8 }}>
        {!conectado ? <Aviso tono="advertencia" titulo={t("misComidas.sinConexion")} texto={t("misComidas.sinConexionTexto")} testID="sin-conexion" /> : null}
        {foto ? (
          <View style={{ borderRadius: tokens.radiusLg, overflow: "hidden" }}>
            <FotoComida uri={urls[foto.ruta] ?? null} ruta={foto.ruta} alto={250} etiqueta={t("misComidas.imagen", { comida: momento })} onFalla={renovar} />
          </View>
        ) : null}
        <Texto tamanio="sm" tono="muted">{fechaLarga(fechaDeIso(comida.fecha)).replace(",", "")}</Texto>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space2 }}>
          <Texto tamanio="3xl" peso="bold" testID="comida-kcal">{formatoKcal(totales.kcal)}</Texto>
          <Texto tono="muted" peso="semibold">{t("nutricion.kcal")}</Texto>
        </View>
        <View style={{ flexDirection: "row", gap: tokens.space2 }}>
          <Macro color={tokens.macroProtein} etiqueta={t("metas.proteinas")} valor={totales.proteinasG} />
          <Macro color={tokens.macroCarbs} etiqueta={t("metas.carbohidratos")} valor={totales.carbohidratosG} />
          <Macro color={tokens.macroFat} etiqueta={t("metas.grasas")} valor={totales.grasasG} />
        </View>

        <Tarjeta style={{ gap: tokens.space3 }}>
          <Dato icono="clock-outline" etiqueta={t("misComidas.hora")}>
            <Texto peso={comida.hora ? "semibold" : "regular"} tono={comida.hora ? "normal" : "subtle"} testID="comida-hora">
              {comida.hora ?? t("misComidas.sinHora")}
            </Texto>
            {comida.horaEsDeCarga ? <Texto tamanio="xs" tono="muted">{t("misComidas.horaDeCarga")}</Texto> : null}
          </Dato>
          <Dato icono="note-text-outline" etiqueta={t("misComidas.nota")}>
            <Texto tono={comida.nota ? "normal" : "subtle"} testID="comida-nota">{comida.nota ?? t("misComidas.sinNota")}</Texto>
          </Dato>
          <Boton
            etiqueta={t(comida.horaCargada || comida.nota ? "misComidas.editarHoraNota" : "misComidas.agregarHoraNota")}
            variante="secundario"
            disabled={!conectado}
            onPress={() => setEditando(true)}
            testID="editar-hora-nota"
          />
        </Tarjeta>

        <EtiquetaSeccion>{t("misComidas.alimentos")}</EtiquetaSeccion>
        <Lista>
          {comida.items.map((i, n) => (
            <View
              key={i.id}
              style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchPrimary, paddingVertical: tokens.space2, paddingHorizontal: tokens.space4, borderTopWidth: n ? 1 : 0, borderTopColor: tokens.colorBorder }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                <Texto tamanio="sm" peso="semibold">{i.nombre}</Texto>
                <Texto tamanio="xs" tono="muted">{textoCantidad(i)}</Texto>
              </View>
              <Texto tamanio="sm" peso="bold">{t("misComidas.kcalDe", { kcal: formatoKcal(i.kcal) })}</Texto>
            </View>
          ))}
        </Lista>

        <Boton
          etiqueta={t("misComidas.verDia")}
          variante="secundario"
          onPress={() => router.navigate({ pathname: "/nutricion", params: { fecha: comida.fecha } })}
          testID="ver-dia"
        />
        {foto ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !conectado }}
            disabled={!conectado}
            onPress={() => {
              setErrorBorrado(null);
              setConfirmando(true);
            }}
            testID="borrar-foto"
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: tokens.space1, minHeight: tokens.touchMin, opacity: conectado ? 1 : 0.45 }}
          >
            <MaterialCommunityIcons name="trash-can-outline" size={18} color={tokens.colorDanger} />
            <Texto tamanio="sm" peso="semibold" tono="peligro">{t("misComidas.borrarFoto")}</Texto>
          </Pressable>
        ) : null}
      </ScrollView>

      {editando ? <HojaHoraNota comida={comida} conectado={conectado} onCerrar={() => setEditando(false)} /> : null}
      <Hoja
        visible={confirmando}
        onCerrar={() => setConfirmando(false)}
        titulo={t("misComidas.borrarFotoTitulo")}
        testID="confirmar-borrado"
        pie={
          <View style={{ gap: tokens.space2 }}>
            {errorBorrado ? <Aviso tono="error" texto={errorBorrado} testID="error-borrado" /> : null}
            <Boton
              etiqueta={t("misComidas.borrarFoto")}
              variante="peligro"
              grande
              cargando={borrar.isPending}
              etiquetaCargando={t("misComidas.borrando")}
              disabled={!conectado}
              onPress={() => void confirmarBorrado()}
              testID="confirmar-borrar-foto"
            />
            <Boton etiqueta={t("misComidas.cancelar")} variante="secundario" onPress={() => setConfirmando(false)} testID="cancelar-borrado" />
          </View>
        }
      >
        <Texto tamanio="sm" tono="muted">{t("misComidas.borrarFotoTexto")}</Texto>
      </Hoja>
    </PantallaEjercicios>
  );
}

function Macro({ color, etiqueta, valor }: { color: string; etiqueta: string; valor: number }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flex: 1, minWidth: 0, gap: tokens.space1, padding: tokens.space2, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2 }}>
      <Texto tamanio="xs" tono="muted" numberOfLines={1}>{etiqueta}</Texto>
      <Texto tamanio="lg" peso="bold">{`${formatoDecimal(valor)}${t("diario.gramos")}`}</Texto>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: color }} />
    </View>
  );
}

function Dato({ icono, etiqueta, children }: { icono: ComponentProps<typeof MaterialCommunityIcons>["name"]; etiqueta: string; children: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", gap: tokens.space3 }}>
      <MaterialCommunityIcons name={icono} size={18} color={tokens.colorTextMuted} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
        {children}
      </View>
    </View>
  );
}

/** "Hora y nota" (mockup 7 y 8). Se monta al abrirla: arranca con lo guardado. */
function HojaHoraNota({ comida, conectado, onCerrar }: { comida: ComidaGaleria; conectado: boolean; onCerrar: () => void }) {
  const { tokens } = useApariencia();
  const guardar = useGuardarHoraYNota(comida.id);
  const [hora, setHora] = useState(comida.horaCargada ?? "");
  const [nota, setNota] = useState(comida.nota ?? "");
  const [salio, setSalio] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const edicion = edicionComidaSchema.safeParse({ hora, nota });
  // Mientras se escribe no se marca error: recién con cuatro caracteres o al salir del campo.
  const horaMala = !edicion.success && edicion.error.issues.some((i) => i.path[0] === "hora") && (salio || hora.length >= 4);

  const confirmar = async (datos: EdicionComida) => {
    setError(null);
    const r = await guardar.mutateAsync(datos);
    if (r.ok) onCerrar();
    else setError(r.mensaje);
  };

  return (
    <Hoja
      visible
      onCerrar={onCerrar}
      titulo={t("misComidas.horaNotaTitulo")}
      testID="hoja-hora-nota"
      pie={
        <View style={{ gap: tokens.space2 }}>
          {!conectado ? <Aviso tono="advertencia" titulo={t("misComidas.sinConexion")} texto={t("misComidas.sinConexionTexto")} /> : null}
          {error ? <Aviso tono="error" texto={error} testID="error-hora-nota" /> : null}
          <Boton
            etiqueta={t("misComidas.guardar")}
            grande
            cargando={guardar.isPending}
            etiquetaCargando={t("misComidas.guardando")}
            disabled={!conectado || !edicion.success}
            onPress={() => {
              if (edicion.success) void confirmar(edicion.data);
            }}
            testID="guardar-hora-nota"
          />
          <Boton etiqueta={t("misComidas.cancelar")} variante="fantasma" onPress={onCerrar} />
        </View>
      }
    >
      <CampoTexto
        etiqueta={t("misComidas.hora")}
        value={hora}
        onChangeText={(v) => setHora(enmascararHora(v))}
        onBlur={() => setSalio(true)}
        keyboardType="number-pad"
        error={horaMala ? t("misComidas.horaInvalida") : undefined}
        ayuda={t("misComidas.horaAyuda")}
        testID="campo-hora"
      />
      <CampoTexto
        etiqueta={t("misComidas.nota")}
        value={nota}
        onChangeText={setNota}
        multiline
        maxLength={NOTA_COMIDA_MAXIMO}
        ayuda={`${nota.length}/${NOTA_COMIDA_MAXIMO}`}
        style={{ minHeight: 108, textAlignVertical: "top", paddingTop: tokens.space3 }}
        testID="campo-nota"
      />
    </Hoja>
  );
}
