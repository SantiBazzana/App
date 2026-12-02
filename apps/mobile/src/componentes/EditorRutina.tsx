import { MaterialCommunityIcons } from "@expo/vector-icons";
import { camposConError, etiquetas, MAX_NOMBRE_RUTINA, MAX_NOTAS_RUTINA, resumenObjetivos, rutinaSchema, segmentosDeRutina } from "@app/shared";
import { router, type Href } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Aviso, CampoTexto, EtiquetaSeccion } from "@/componentes/Basicos";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { usePreferencias } from "@/estado/preferencias";
import { useBorradorRutina, useContextoRutinas, useMutacionesRutina, rutinaDelBorrador, type ItemBorrador } from "@/estado/rutinas";
import { t } from "@/i18n/t";
import { codigoDeErrorRutina } from "@/lib/rutinas";
import { useApariencia } from "@/tema/apariencia";
import { BotonIcono, Dialogo, Hoja, PantallaEjercicios, volver } from "./Ejercicios";
import { HojaObjetivos } from "./HojaObjetivos";
import { ListaReordenable } from "./ListaReordenable";
import { MiniaturaEjercicio, OpcionMenu } from "./Rutinas";
import { Texto } from "./Texto";

/** Botón de texto de la barra superior ("Cancelar", "Guardar"). */
export function BotonTexto({ texto, onPress, acento, disabled, testID }: { texto: string; onPress: () => void; acento?: boolean; disabled?: boolean; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={{ minHeight: tokens.touchMin, minWidth: tokens.touchMin, justifyContent: "center", paddingHorizontal: tokens.space3, opacity: disabled ? 0.45 : 1 }}
    >
      <Texto peso="semibold" tono={acento ? "acento" : "muted"}>{texto}</Texto>
    </Pressable>
  );
}

/** Tarjeta de un ejercicio del editor: manija, nombre, objetivos y menú. */
function TarjetaEjercicio({
  item,
  resumen,
  conError,
  onObjetivos,
  onOpciones,
  onArrastrar,
  arrastrando,
}: {
  item: ItemBorrador;
  resumen: string;
  conError: boolean;
  onObjetivos: () => void;
  onOpciones: () => void;
  onArrastrar: () => void;
  arrastrando: boolean;
}) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space2,
        paddingVertical: tokens.space2,
        paddingLeft: tokens.space2,
        backgroundColor: tokens.colorSurface,
        borderWidth: arrastrando || conError ? 2 : 1,
        borderColor: conError ? tokens.colorDanger : arrastrando ? tokens.brandAccent : tokens.colorBorder,
        borderRadius: tokens.radiusLg,
        boxShadow: arrastrando ? tokens.shadowLg : undefined,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("editorRutina.mover", { nombre: item.info.nombre })}
        onLongPress={onArrastrar}
        delayLongPress={200}
        style={{ width: 32, minHeight: tokens.touchMin, alignItems: "center", justifyContent: "center" }}
      >
        <MaterialCommunityIcons name="drag-vertical" size={22} color={tokens.colorTextSubtle} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.info.nombre}, ${resumen || t("editorRutina.sinObjetivos")}`}
        onPress={onObjetivos}
        onLongPress={onArrastrar}
        style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchMin }}
        testID={`tarjeta-${item.info.nombre}`}
      >
        <MiniaturaEjercicio info={item.info} />
        <View style={{ flex: 1 }}>
          <Texto peso="semibold" numberOfLines={2}>{item.info.nombre}</Texto>
          <Texto tamanio="sm" tono="muted">{resumen || t("editorRutina.sinObjetivos")}</Texto>
        </View>
      </Pressable>
      <BotonIcono icono="dots-horizontal" etiqueta={t("editorRutina.opciones", { nombre: item.info.nombre })} onPress={onOpciones} testID={`opciones-${item.info.nombre}`} />
    </View>
  );
}

/**
 * Editor de una rutina propia (D4 a D7): nombre, notas y ejercicios en memoria hasta "Guardar",
 * que manda todo junto a `guardar_rutina`.
 */
export function EditorRutina({ titulo, respaldo }: { titulo: string; respaldo: Href }) {
  const { tokens } = useApariencia();
  const { nombre: nombreCadena } = useCadenaDeLaApp();
  const { preferencias } = usePreferencias();
  const { soloLectura } = useContextoRutinas();
  const b = useBorradorRutina();
  const { guardar } = useMutacionesRutina();
  const [objetivosDe, setObjetivosDe] = useState<number | null>(null);
  const [opcionesDe, setOpcionesDe] = useState<number | null>(null);
  const [descartar, setDescartar] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const [intento, setIntento] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);

  const { borrador } = b;
  const validacion = useMemo(() => rutinaSchema.safeParse(rutinaDelBorrador(borrador)), [borrador]);
  const erroresNombre = intento && camposConError(validacion).includes("nombre");
  const ejerciciosConError = useMemo(() => {
    if (validacion.success) return new Set<number>();
    return new Set(validacion.error.issues.filter((i) => i.path[0] === "ejercicios" && typeof i.path[1] === "number").map((i) => i.path[1] as number));
  }, [validacion]);

  // Etiqueta "Superserie" o "Circuito" sobre el primero de cada grupo.
  const grupos = useMemo(() => {
    const porIndice = new Map<number, "superserie" | "circuito">();
    const enGrupo = new Set<number>();
    for (const s of segmentosDeRutina(borrador.items)) {
      if (s.tipo === "suelto") continue;
      porIndice.set(s.indices[0]!, s.tipo);
      s.indices.forEach((i) => enGrupo.add(i));
    }
    return { porIndice, enGrupo };
  }, [borrador.items]);

  const salir = () => volver(respaldo);
  const cancelar = () => (b.hayCambios ? setDescartar(true) : salir());

  const guardarYSalir = async () => {
    setIntento(true);
    setErrorGuardar(null);
    if (!validacion.success) {
      const indice = [...ejerciciosConError][0];
      const item = indice != null ? borrador.items[indice] : undefined;
      setErrorGuardar(item ? t("editorRutina.errorEjercicio", { nombre: item.info.nombre }) : null);
      return;
    }
    try {
      const id = await guardar.mutateAsync({ id: borrador.rutinaId, rutina: validacion.data });
      b.iniciar(borrador);
      if (borrador.rutinaId) salir();
      else router.replace({ pathname: "/rutinas/[id]", params: { id } });
    } catch (e) {
      setErrorGuardar(t(`rutinas.errores.${codigoDeErrorRutina(e)}`));
    }
  };

  const item = (i: number | null) => (i == null ? undefined : borrador.items[i]);
  const opciones = item(opcionesDe);
  const conObjetivos = item(objetivosDe);
  const cerrarOpciones = (accion: () => void) => () => {
    accion();
    setOpcionesDe(null);
  };

  return (
    <PantallaEjercicios testID="editor-rutina">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: tokens.touchPrimary, paddingHorizontal: tokens.space2 }}>
        <BotonTexto texto={t("editorRutina.cancelar")} onPress={cancelar} testID="cancelar-editor" />
        <Texto peso="semibold" accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: "center" }}>{titulo}</Texto>
        <BotonTexto
          texto={guardar.isPending ? t("editorRutina.guardando") : t("editorRutina.guardar")}
          acento
          disabled={soloLectura || guardar.isPending}
          onPress={() => void guardarYSalir()}
          testID="guardar-rutina"
        />
      </View>
      <ScrollView scrollEnabled={!arrastrando} contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }} keyboardShouldPersistTaps="handled">
        {soloLectura ? (
          <Aviso tono="advertencia" titulo={t("rutinas.suspendidoTitulo")} texto={t("rutinas.suspendidoTexto", { cadena: nombreCadena })} />
        ) : null}
        <CampoTexto
          etiqueta={t("editorRutina.nombre")}
          placeholder={t("editorRutina.nombrePlaceholder")}
          value={borrador.nombre}
          onChangeText={(nombre) => b.cambiar({ nombre })}
          maxLength={MAX_NOMBRE_RUTINA}
          error={erroresNombre ? t("editorRutina.nombreError") : undefined}
          testID="campo-nombre-rutina"
        />
        <CampoTexto
          etiqueta={t("editorRutina.notas")}
          placeholder={t("editorRutina.notasPlaceholder")}
          value={borrador.notas}
          onChangeText={(notas) => b.cambiar({ notas })}
          maxLength={MAX_NOTAS_RUTINA}
          multiline
          testID="campo-notas-rutina"
        />
        <EtiquetaSeccion>{t("editorRutina.ejercicios", { n: borrador.items.length })}</EtiquetaSeccion>
        {borrador.items.length === 0 ? <Texto tamanio="sm" tono="muted">{t("editorRutina.vacio")}</Texto> : null}
        <ListaReordenable
          items={borrador.items}
          clave={(x) => x.clave}
          onMover={b.mover}
          onArrastrando={setArrastrando}
          renderItem={(x, i, empezarArrastre, activo) => {
            const tipoGrupo = grupos.porIndice.get(i);
            const enGrupo = grupos.enGrupo.has(i);
            return (
              <View style={enGrupo ? { paddingLeft: tokens.space3, borderLeftWidth: 4, borderLeftColor: tokens.brandAccent, gap: tokens.space1 } : undefined}>
                {tipoGrupo ? (
                  <Texto tamanio="xs" peso="bold" tono="acento" mayusculas>{etiquetas.grupoRutina[tipoGrupo]}</Texto>
                ) : null}
                <TarjetaEjercicio
                  item={x}
                  resumen={resumenObjetivos(x.objetivos, x.info.tipo, preferencias.unidadPeso)}
                  conError={intento && ejerciciosConError.has(i)}
                  onObjetivos={() => setObjetivosDe(i)}
                  onOpciones={() => setOpcionesDe(i)}
                  onArrastrar={empezarArrastre}
                  arrastrando={activo}
                />
              </View>
            );
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("editorRutina.agregar")}
          onPress={() => router.push("/rutinas/elegir-ejercicios")}
          testID="agregar-ejercicios"
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: tokens.space2,
            minHeight: tokens.touchPrimary,
            borderRadius: tokens.radiusLg,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: tokens.colorBorderStrong,
          }}
        >
          <MaterialCommunityIcons name="plus" size={20} color={tokens.brandAccentText} />
          <Texto peso="semibold" tono="acento">{t("editorRutina.agregar")}</Texto>
        </Pressable>
        {errorGuardar ? <Aviso tono="error" texto={errorGuardar} testID="error-guardar" /> : null}
      </ScrollView>

      <Hoja visible={opciones != null} onCerrar={() => setOpcionesDe(null)} titulo={opciones?.info.nombre} testID="opciones-ejercicio">
        {opcionesDe != null ? (
          <>
            <OpcionMenu icono="target" texto={t("editorRutina.menu.objetivos")} onPress={cerrarOpciones(() => setObjetivosDe(opcionesDe))} />
            {opcionesDe < borrador.items.length - 1 ? (
              <OpcionMenu icono="link-variant" texto={t("editorRutina.menu.agrupar")} onPress={cerrarOpciones(() => b.agrupar(opcionesDe))} />
            ) : null}
            {opciones?.grupoSuperserie != null ? (
              <OpcionMenu icono="link-variant-off" texto={t("editorRutina.menu.desagrupar")} onPress={cerrarOpciones(() => b.desagrupar(opcionesDe))} />
            ) : null}
            {opcionesDe > 0 ? (
              <OpcionMenu icono="arrow-up" texto={t("editorRutina.menu.subir")} onPress={cerrarOpciones(() => b.mover(opcionesDe, opcionesDe - 1))} />
            ) : null}
            {opcionesDe < borrador.items.length - 1 ? (
              <OpcionMenu icono="arrow-down" texto={t("editorRutina.menu.bajar")} onPress={cerrarOpciones(() => b.mover(opcionesDe, opcionesDe + 1))} />
            ) : null}
            <OpcionMenu icono="trash-can-outline" texto={t("editorRutina.menu.quitar")} peligro onPress={cerrarOpciones(() => b.quitar(opcionesDe))} />
          </>
        ) : null}
      </Hoja>
      <HojaObjetivos
        visible={conObjetivos != null}
        info={conObjetivos?.info ?? null}
        objetivos={conObjetivos?.objetivos ?? {}}
        unidad={preferencias.unidadPeso}
        onCerrar={() => setObjetivosDe(null)}
        onListo={(o) => {
          if (objetivosDe != null) b.cambiarObjetivos(objetivosDe, o);
          setObjetivosDe(null);
        }}
      />
      <Dialogo
        visible={descartar}
        titulo={t("editorRutina.descartarTitulo")}
        texto={t("editorRutina.descartarTexto")}
        confirmar={t("editorRutina.descartar")}
        cancelar={t("editorRutina.seguir")}
        onConfirmar={() => {
          setDescartar(false);
          salir();
        }}
        onCancelar={() => setDescartar(false)}
      />
    </PantallaEjercicios>
  );
}

