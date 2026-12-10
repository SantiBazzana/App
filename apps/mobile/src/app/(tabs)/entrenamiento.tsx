import { MaterialCommunityIcons } from "@expo/vector-icons";
import { resumenDeEjercicios } from "@app/shared";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { Aviso, EstadoVacio, EtiquetaSeccion, Lista } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Dialogo, EstadoCentrado, Hoja } from "@/componentes/Ejercicios";
import { Pantalla } from "@/componentes/Pantalla";
import { DialogoTexto, EncabezadoCarpeta, Etiqueta, FilaRutina, OpcionMenu } from "@/componentes/Rutinas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useCarpetas, useContextoRutinas, useMutacionesRutina, useRutinas } from "@/estado/rutinas";
import { tituloSesionVacia, useEmpezarSesion } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { codigoDeErrorRutina, primerNombre, seccionesMisRutinas, type Carpeta, type ResumenRutina } from "@/lib/rutinas";
import { useApariencia } from "@/tema/apariencia";

const MAX_NOMBRE_CARPETA = 60;

type DialogoCarpeta = { tipo: "nueva" } | { tipo: "renombrar"; carpeta: Carpeta } | { tipo: "borrar"; carpeta: Carpeta; cantidad: number } | null;

const subtitulo = (r: ResumenRutina) => resumenDeEjercicios(r.resumen, r.cantidadEjercicios);
const abrirRutina = (id: string) => router.push({ pathname: "/rutinas/[id]", params: { id } });

// "Mis rutinas" en la pestaña Entrenamiento (C-13 D1) y el empezar vacío de la sesión en vivo (C-16).
export default function Entrenamiento() {
  const { tokens } = useApariencia();
  const sesionNueva = useEmpezarSesion();
  const moduloMaquinas = useCadenaDeLaApp().cadena?.moduloMaquinas ?? false;
  const { usuarioId, soloLectura } = useContextoRutinas();
  const rutinas = useRutinas();
  const carpetas = useCarpetas();
  const { crearCarpeta, renombrarCarpeta, borrarCarpeta } = useMutacionesRutina();
  const [plegadas, setPlegadas] = useState<ReadonlySet<string>>(new Set());
  const [menuCarpeta, setMenuCarpeta] = useState<{ carpeta: Carpeta; cantidad: number } | null>(null);
  const [dialogo, setDialogo] = useState<DialogoCarpeta>(null);
  const [error, setError] = useState<string | null>(null);

  const secciones = useMemo(
    () => seccionesMisRutinas(rutinas.data ?? [], carpetas.data ?? [], usuarioId),
    [rutinas.data, carpetas.data, usuarioId],
  );

  const alternar = (id: string) =>
    setPlegadas((p) => {
      const nuevo = new Set(p);
      if (nuevo.has(id)) nuevo.delete(id);
      else nuevo.add(id);
      return nuevo;
    });

  const confirmarCarpeta = async (nombre: string) => {
    setError(null);
    try {
      if (dialogo?.tipo === "nueva") await crearCarpeta.mutateAsync({ nombre, orden: secciones.carpetas.length });
      if (dialogo?.tipo === "renombrar") await renombrarCarpeta.mutateAsync({ id: dialogo.carpeta.id, nombre });
      if (dialogo?.tipo === "borrar") await borrarCarpeta.mutateAsync(dialogo.carpeta.id);
      setDialogo(null);
    } catch (e) {
      setDialogo(null);
      setError(t(`rutinas.errores.${codigoDeErrorRutina(e)}`));
    }
  };

  const errorLista = rutinas.isError ? codigoDeErrorRutina(rutinas.error) : null;
  const botonesRutinas = (
    <View style={{ flexDirection: "row", gap: tokens.space2 }}>
      <View style={{ flex: 1 }}>
        <Boton etiqueta={t("entrenamiento.nuevaRutina")} variante="secundario" disabled={soloLectura} onPress={() => router.push("/rutinas/nueva")} testID="nueva-rutina" />
      </View>
      <View style={{ flex: 1 }}>
        <Boton etiqueta={t("entrenamiento.explorarCorto")} variante="secundario" onPress={() => router.push("/rutinas/explorar")} testID="explorar" />
      </View>
    </View>
  );

  let contenido;
  if (rutinas.isPending) {
    contenido = <ActivityIndicator accessibilityLabel={t("entrenamiento.cargando")} color={tokens.brandAccentText} />;
  } else if (errorLista) {
    contenido = (
      <EstadoCentrado
        icono={errorLista === "SIN_CONEXION" ? "wifi-off" : "alert-outline"}
        titulo={t(errorLista === "SIN_CONEXION" ? "rutinas.sinConexionTitulo" : "rutinas.errorTitulo")}
        texto={t(errorLista === "SIN_CONEXION" ? "rutinas.sinConexionTexto" : "rutinas.errorTexto")}
        testID="error-rutinas"
      >
        <Boton etiqueta={t("rutinas.reintentar")} variante="secundario" onPress={() => void rutinas.refetch()} />
      </EstadoCentrado>
    );
  } else if (secciones.vacio && secciones.carpetas.length === 0) {
    contenido = (
      <EstadoVacio
        icono={<MaterialCommunityIcons name="clipboard-text-outline" size={28} color={tokens.brandAccentText} />}
        titulo={t("entrenamiento.vacioTitulo")}
        texto={t("entrenamiento.vacioTexto")}
      >
        <Boton etiqueta={t("entrenamiento.nuevaRutina")} disabled={soloLectura} onPress={() => router.push("/rutinas/nueva")} testID="nueva-rutina" />
        <Boton etiqueta={t("entrenamiento.explorar")} variante="fantasma" onPress={() => router.push("/rutinas/explorar")} />
      </EstadoVacio>
    );
  } else {
    contenido = (
      <>
        {botonesRutinas}
        {secciones.asignadas.length > 0 ? (
          <>
            <EtiquetaSeccion>{t("entrenamiento.deTuEntrenador")}</EtiquetaSeccion>
            <Lista>
              {secciones.asignadas.map((r, i) => (
                <FilaRutina
                  key={r.id}
                  nombre={r.nombre}
                  subtitulo={subtitulo(r)}
                  primera={i === 0}
                  onPress={() => abrirRutina(r.id)}
                  derecha={r.autorNombre ? <Etiqueta texto={t("entrenamiento.deAutor", { nombre: primerNombre(r.autorNombre) ?? "" })} tono="entrenador" /> : undefined}
                />
              ))}
            </Lista>
          </>
        ) : null}
        {secciones.carpetas.length > 0 ? (
          <Lista>
            {secciones.carpetas.map(({ carpeta, rutinas: deLaCarpeta }, i) => {
              const abierta = !plegadas.has(carpeta.id);
              return (
                <View key={carpeta.id}>
                  <EncabezadoCarpeta
                    nombre={carpeta.nombre}
                    cantidad={deLaCarpeta.length}
                    abierta={abierta}
                    primera={i === 0}
                    onAlternar={() => alternar(carpeta.id)}
                    onOpciones={soloLectura ? undefined : () => setMenuCarpeta({ carpeta, cantidad: deLaCarpeta.length })}
                  />
                  {abierta && deLaCarpeta.length === 0 ? (
                    <Texto tamanio="sm" tono="muted" style={{ paddingHorizontal: tokens.space4, paddingVertical: tokens.space3, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
                      {t("entrenamiento.carpetaVacia")}
                    </Texto>
                  ) : null}
                  {abierta
                    ? deLaCarpeta.map((r) => <FilaRutina key={r.id} nombre={r.nombre} subtitulo={subtitulo(r)} onPress={() => abrirRutina(r.id)} />)
                    : null}
                </View>
              );
            })}
          </Lista>
        ) : null}
        {/* Las rutinas sin carpeta van en su propio bloque, para que no parezcan de la última carpeta. */}
        {secciones.sueltas.length > 0 ? (
          <Lista>
            {secciones.sueltas.map((r, i) => (
              <FilaRutina key={r.id} nombre={r.nombre} subtitulo={subtitulo(r)} primera={i === 0} onPress={() => abrirRutina(r.id)} />
            ))}
          </Lista>
        ) : null}
        {!soloLectura ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("entrenamiento.nuevaCarpeta")}
            onPress={() => setDialogo({ tipo: "nueva" })}
            style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2, minHeight: tokens.touchMin, alignSelf: "flex-start" }}
            testID="nueva-carpeta"
          >
            <MaterialCommunityIcons name="folder-plus-outline" size={20} color={tokens.brandAccentText} />
            <Texto tamanio="sm" peso="semibold" tono="acento">{t("entrenamiento.nuevaCarpeta")}</Texto>
          </Pressable>
        ) : null}
      </>
    );
  }

  return (
    <Pantalla>
      <Texto tamanio="2xl" peso="bold">{t("entrenamiento.titulo")}</Texto>
      <Boton
        etiqueta={t("entrenamiento.empezarVacio")}
        grande
        disabled={!sesionNueva.disponible}
        onPress={() => sesionNueva.empezar({ titulo: tituloSesionVacia() })}
        testID="empezar-vacio"
      />
      {moduloMaquinas ? (
        <View style={{ gap: tokens.space1 }}>
          <Boton etiqueta={t("entrenamiento.escanearMaquina")} variante="secundario" onPress={() => router.push("/maquina/escanear")} testID="escanear-maquina" />
          <Texto tamanio="xs" tono="muted">{t("entrenamiento.escanearMaquinaTexto")}</Texto>
        </View>
      ) : null}
      {sesionNueva.dialogo}
      <Lista>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("entrenamiento.ejercicios")}
          accessibilityHint={t("entrenamiento.ejerciciosTexto")}
          onPress={() => router.push("/ejercicios")}
          testID="abrir-ejercicios"
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.space3,
            minHeight: tokens.touchPrimary + tokens.space2,
            paddingHorizontal: tokens.space4,
            paddingVertical: tokens.space2,
            backgroundColor: pressed ? tokens.colorSurface2 : "transparent",
          })}
        >
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
            <MaterialCommunityIcons name="book-open-variant" size={20} color={tokens.brandAccentText} />
          </View>
          <View style={{ flex: 1 }}>
            <Texto peso="semibold">{t("entrenamiento.ejercicios")}</Texto>
            <Texto tamanio="sm" tono="muted">{t("entrenamiento.ejerciciosTexto")}</Texto>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={tokens.colorTextMuted} />
        </Pressable>
      </Lista>
      <EtiquetaSeccion>{t("entrenamiento.misRutinas")}</EtiquetaSeccion>
      {contenido}
      {error ? <Aviso tono="error" texto={error} testID="error-carpeta" /> : null}

      <Hoja
        visible={menuCarpeta !== null}
        onCerrar={() => setMenuCarpeta(null)}
        titulo={menuCarpeta?.carpeta.nombre}
        testID="menu-carpeta"
        pie={<Boton etiqueta={t("rutinas.cancelar")} variante="secundario" onPress={() => setMenuCarpeta(null)} />}
      >
        <OpcionMenu
          icono="pencil-outline"
          texto={t("rutinas.carpeta.renombrar")}
          onPress={() => {
            if (menuCarpeta) setDialogo({ tipo: "renombrar", carpeta: menuCarpeta.carpeta });
            setMenuCarpeta(null);
          }}
        />
        <OpcionMenu
          icono="trash-can-outline"
          texto={t("rutinas.carpeta.borrar")}
          peligro
          onPress={() => {
            if (menuCarpeta) setDialogo({ tipo: "borrar", ...menuCarpeta });
            setMenuCarpeta(null);
          }}
        />
      </Hoja>
      <DialogoTexto
        visible={dialogo?.tipo === "nueva" || dialogo?.tipo === "renombrar"}
        titulo={dialogo?.tipo === "renombrar" ? t("rutinas.carpeta.renombrarTitulo") : t("rutinas.nuevaCarpeta")}
        etiqueta={t("rutinas.carpeta.nombre")}
        ayuda={t("rutinas.carpeta.ayuda")}
        valorInicial={dialogo?.tipo === "renombrar" ? dialogo.carpeta.nombre : ""}
        maximo={MAX_NOMBRE_CARPETA}
        confirmar={dialogo?.tipo === "renombrar" ? t("rutinas.carpeta.guardar") : t("rutinas.carpeta.crear")}
        cargando={crearCarpeta.isPending || renombrarCarpeta.isPending}
        onConfirmar={(nombre) => void confirmarCarpeta(nombre)}
        onCancelar={() => setDialogo(null)}
      />
      <Dialogo
        visible={dialogo?.tipo === "borrar"}
        titulo={dialogo?.tipo === "borrar" ? t("rutinas.carpeta.borrarTitulo", { nombre: dialogo.carpeta.nombre }) : ""}
        texto={
          dialogo?.tipo === "borrar"
            ? dialogo.cantidad > 1
              ? t("rutinas.carpeta.borrarTexto", { n: dialogo.cantidad })
              : dialogo.cantidad === 1
                ? t("rutinas.carpeta.borrarTextoUna")
                : t("rutinas.carpeta.borrarTextoVacia")
            : ""
        }
        confirmar={t("rutinas.carpeta.borrar")}
        cargando={borrarCarpeta.isPending}
        onConfirmar={() => void confirmarCarpeta("")}
        onCancelar={() => setDialogo(null)}
      />
    </Pantalla>
  );
}
