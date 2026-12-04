import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, Dialogo, EstadoCentrado, FilaOpcion, Hoja, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { Avatar, AvisoBreve, DialogoTexto, Etiqueta, ListaEjerciciosRutina, OpcionMenu } from "@/componentes/Rutinas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { usePreferencias } from "@/estado/preferencias";
import { useCarpetas, useContextoRutinas, useMutacionesRutina, useRutina, useRutinaGuardada, useRutinas } from "@/estado/rutinas";
import { useEmpezarSesion } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { codigoDeErrorRutina, origenDeLaCopia, tipoDeRutina, type DetalleRutina, type ResumenRutina } from "@/lib/rutinas";
import { planDeRutina } from "@/offline/cache-catalogo";
import { useApariencia } from "@/tema/apariencia";

type AvisoCopia = "copiada" | "duplicada";
type Parametros = { id: string; aviso?: AvisoCopia };

/** Origen bajo el nombre: copia, asignada por el entrenador o plantilla (D3). */
function Origen({ detalle, resumen, tipo }: { detalle: DetalleRutina; resumen: ResumenRutina | undefined; tipo: ReturnType<typeof tipoDeRutina> }) {
  const { tokens } = useApariencia();
  if (tipo === "asignada") {
    const autor = resumen?.autorNombre ?? "";
    return (
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: tokens.space2 }}>
        {autor ? <Avatar nombre={autor} /> : null}
        <Texto tamanio="sm" tono="muted">{t("rutinas.asignadaPor", { nombre: autor })}</Texto>
        <Etiqueta texto={t("rutinas.soloLectura")} />
      </View>
    );
  }
  if (tipo === "plantilla") {
    const texto =
      detalle.propietario === "plataforma"
        ? t("rutinas.plantillaGeneral")
        : detalle.propietario === "gimnasio"
          ? t("rutinas.delGimnasio")
          : t("rutinas.deAutor", { nombre: resumen?.autorNombre ?? "" });
    return <Etiqueta texto={texto} tono={detalle.propietario === "gimnasio" ? "acento" : "neutra"} />;
  }
  if (detalle.origenRutinaId) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
        <MaterialCommunityIcons name="content-copy" size={16} color={tokens.colorTextMuted} />
        <Texto tamanio="sm" tono="muted">{origenDeLaCopia(detalle.origenPropietario)}</Texto>
      </View>
    );
  }
  return null;
}

export default function DetalleRutinaPantalla() {
  const { id, aviso } = useLocalSearchParams<Parametros>();
  const { tokens } = useApariencia();
  const { nombre: nombreCadena } = useCadenaDeLaApp();
  const { preferencias } = usePreferencias();
  const { usuarioId, soloLectura } = useContextoRutinas();
  const consulta = useRutina(id);
  // C-16 (D11): sin conexión, la última versión guardada en el teléfono.
  const sinConexion = !consulta.data && consulta.isError && codigoDeErrorRutina(consulta.error) === "SIN_CONEXION";
  const guardada = useRutinaGuardada(id, sinConexion);
  const sesionNueva = useEmpezarSesion();
  const lista = useRutinas();
  const carpetas = useCarpetas();
  const { copiar, borrar, mover, crearCarpeta } = useMutacionesRutina();
  const [menu, setMenu] = useState(false);
  const [hojaMover, setHojaMover] = useState(false);
  const [nuevaCarpeta, setNuevaCarpeta] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [avisoBreve, setAvisoBreve] = useState<string | null>(aviso ? t(aviso === "copiada" ? "rutinas.copiada" : "rutinas.duplicada") : null);
  const cerrarAviso = useCallback(() => setAvisoBreve(null), []);

  const detalle = consulta.data ?? (sinConexion ? (guardada.data ?? undefined) : undefined);
  const deLaCopiaGuardada = !consulta.data && !!detalle;
  const resumen = useMemo(() => lista.data?.find((r) => r.id === id), [lista.data, id]);
  const tipo = detalle
    ? tipoDeRutina(
        { propietario: detalle.propietario, autorId: detalle.usuarioId, esPlantilla: detalle.esPlantilla, asignada: resumen?.asignada ?? false },
        usuarioId,
      )
    : "ajena";
  const propia = tipo === "propia";

  const fallo = (e: unknown) => setErrorAccion(t(`rutinas.errores.${codigoDeErrorRutina(e)}`));

  const copiarYAbrir = async (cual: AvisoCopia) => {
    if (!detalle) return;
    setMenu(false);
    setErrorAccion(null);
    try {
      const copia = await copiar.mutateAsync(detalle.id);
      router.replace({ pathname: "/rutinas/[id]", params: { id: copia, aviso: cual } });
    } catch (e) {
      fallo(e);
    }
  };
  const borrarYVolver = async () => {
    if (!detalle) return;
    try {
      await borrar.mutateAsync(detalle.id);
      setConfirmarBorrado(false);
      volver("/entrenamiento");
    } catch (e) {
      setConfirmarBorrado(false);
      fallo(e);
    }
  };
  const moverA = async (carpetaId: string | null) => {
    if (!detalle) return;
    setHojaMover(false);
    try {
      await mover.mutateAsync({ id: detalle.id, carpetaId });
      await consulta.refetch();
    } catch (e) {
      fallo(e);
    }
  };
  const crearYMover = async (nombre: string) => {
    try {
      const carpetaId = await crearCarpeta.mutateAsync({ nombre, orden: carpetas.data?.length ?? 0 });
      setNuevaCarpeta(false);
      await moverA(carpetaId);
    } catch (e) {
      setNuevaCarpeta(false);
      fallo(e);
    }
  };

  if (consulta.isPending || (sinConexion && guardada.isPending)) {
    return (
      <PantallaEjercicios>
        <BarraNavegacion respaldo="/entrenamiento" />
        <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />
      </PantallaEjercicios>
    );
  }
  if (!detalle) {
    const codigo = codigoDeErrorRutina(consulta.error);
    return (
      <PantallaEjercicios>
        <BarraNavegacion respaldo="/entrenamiento" />
        {codigo === "SIN_CONEXION" ? (
          <EstadoCentrado icono="wifi-off" titulo={t("rutinas.necesitasConexionTitulo")} texto={t("rutinas.necesitasConexionTexto")} testID="sin-conexion">
            <Boton etiqueta={t("rutinas.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
          </EstadoCentrado>
        ) : (
          <EstadoCentrado icono="clipboard-remove-outline" titulo={t("rutinas.inexistenteTitulo")} texto={t("rutinas.inexistenteTexto")} testID="rutina-inexistente" />
        )}
      </PantallaEjercicios>
    );
  }

  const acciones =
    propia && !soloLectura ? (
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("rutinas.editar")}
          onPress={() => router.push({ pathname: "/rutinas/[id]/editar", params: { id: detalle.id } })}
          style={{ minHeight: tokens.touchMin, justifyContent: "center", paddingHorizontal: tokens.space2 }}
          testID="editar-rutina"
        >
          <Texto peso="semibold" tono="acento">{t("rutinas.editar")}</Texto>
        </Pressable>
        <BotonIcono icono="dots-horizontal" etiqueta={t("rutinas.masAcciones")} onPress={() => setMenu(true)} testID="mas-acciones" />
      </View>
    ) : undefined;

  const puedeCopiar = tipo === "asignada" || tipo === "plantilla";

  return (
    <PantallaEjercicios testID="detalle-rutina">
      <BarraNavegacion respaldo="/entrenamiento" derecha={acciones} />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        {soloLectura ? (
          <Aviso tono="advertencia" titulo={t("rutinas.suspendidoTitulo")} texto={t("rutinas.suspendidoTexto", { cadena: nombreCadena })} testID="rutinas-suspendido" />
        ) : null}
        {deLaCopiaGuardada ? (
          <Aviso tono="advertencia" titulo={t("rutinas.guardadaTitulo")} texto={t("rutinas.guardadaTexto")} testID="rutina-guardada" />
        ) : null}
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{detalle.nombre}</Texto>
        <Origen detalle={detalle} resumen={resumen} tipo={tipo} />
        {detalle.notas ? <Texto tamanio="sm" tono="muted">{detalle.notas}</Texto> : null}
        {detalle.ejercicios.length > 0 ? (
          <ListaEjerciciosRutina ejercicios={detalle.ejercicios} unidad={preferencias.unidadPeso} />
        ) : (
          <Texto tamanio="sm" tono="muted">{t("rutinas.sinEjercicios")}</Texto>
        )}
        {errorAccion ? <Aviso tono="error" texto={errorAccion} testID="error-accion" /> : null}
      </ScrollView>
      <View style={{ padding: tokens.space4, gap: tokens.space2, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
        {tipo === "plantilla" ? (
          <Boton
            etiqueta={t("rutinas.copiarAMisRutinas")}
            grande
            disabled={soloLectura}
            cargando={copiar.isPending}
            etiquetaCargando={t("rutinas.copiando")}
            onPress={() => void copiarYAbrir("copiada")}
            testID="copiar-rutina"
          />
        ) : (
          <>
            <Boton
              etiqueta={t("rutinas.empezar")}
              grande
              disabled={!sesionNueva.disponible}
              onPress={() => sesionNueva.empezar(planDeRutina(detalle))}
              testID="empezar-rutina"
            />
            {puedeCopiar && !deLaCopiaGuardada ? (
              <Boton
                etiqueta={t("rutinas.copiarParaEditar")}
                variante="secundario"
                disabled={soloLectura}
                cargando={copiar.isPending}
                etiquetaCargando={t("rutinas.copiando")}
                onPress={() => void copiarYAbrir("copiada")}
                testID="copiar-rutina"
              />
            ) : null}
          </>
        )}
      </View>
      <AvisoBreve texto={avisoBreve} onFin={cerrarAviso} />
      {sesionNueva.dialogo}

      <Hoja visible={menu} onCerrar={() => setMenu(false)} testID="menu-rutina" pie={<Boton etiqueta={t("rutinas.cancelar")} variante="secundario" onPress={() => setMenu(false)} />}>
        <OpcionMenu
          icono="pencil-outline"
          texto={t("rutinas.editar")}
          onPress={() => {
            setMenu(false);
            router.push({ pathname: "/rutinas/[id]/editar", params: { id: detalle.id } });
          }}
        />
        <OpcionMenu icono="content-copy" texto={t("rutinas.duplicar")} onPress={() => void copiarYAbrir("duplicada")} testID="duplicar-rutina" />
        <OpcionMenu
          icono="folder-move-outline"
          texto={t("rutinas.moverACarpeta")}
          onPress={() => {
            setMenu(false);
            setHojaMover(true);
          }}
          testID="mover-rutina"
        />
        <OpcionMenu
          icono="trash-can-outline"
          texto={t("rutinas.borrar")}
          peligro
          onPress={() => {
            setMenu(false);
            setConfirmarBorrado(true);
          }}
          testID="borrar-rutina"
        />
      </Hoja>
      <Hoja visible={hojaMover} onCerrar={() => setHojaMover(false)} titulo={t("rutinas.moverTitulo", { nombre: detalle.nombre })} testID="hoja-mover">
        {(carpetas.data ?? []).map((c) => (
          <FilaOpcion key={c.id} titulo={c.nombre} elegido={detalle.carpetaId === c.id} onPress={() => void moverA(c.id)} />
        ))}
        <FilaOpcion titulo={t("rutinas.sinCarpeta")} elegido={!detalle.carpetaId} onPress={() => void moverA(null)} />
        <OpcionMenu
          icono="plus"
          texto={t("rutinas.nuevaCarpeta")}
          onPress={() => {
            setHojaMover(false);
            setNuevaCarpeta(true);
          }}
          testID="mover-nueva-carpeta"
        />
      </Hoja>
      <DialogoTexto
        visible={nuevaCarpeta}
        titulo={t("rutinas.nuevaCarpeta")}
        etiqueta={t("rutinas.carpeta.nombre")}
        ayuda={t("rutinas.carpeta.ayuda")}
        valorInicial=""
        maximo={60}
        confirmar={t("rutinas.carpeta.crear")}
        cargando={crearCarpeta.isPending}
        onConfirmar={(nombre) => void crearYMover(nombre)}
        onCancelar={() => setNuevaCarpeta(false)}
      />
      <Dialogo
        visible={confirmarBorrado}
        titulo={t("rutinas.borrarTitulo", { nombre: detalle.nombre })}
        texto={t("rutinas.borrarTexto")}
        confirmar={t("rutinas.borrar")}
        cargando={borrar.isPending}
        etiquetaCargando={t("rutinas.borrando")}
        onConfirmar={() => void borrarYVolver()}
        onCancelar={() => setConfirmarBorrado(false)}
      />
    </PantallaEjercicios>
  );
}
