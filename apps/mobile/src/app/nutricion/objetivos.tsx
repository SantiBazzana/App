import {
  calcularEdad,
  etiquetas,
  MAYORIA_DE_EDAD,
  mostrarPeso,
  NIVELES_ACTIVIDAD,
  OBJETIVOS,
  SEXOS,
  type NivelActividad,
  type Objetivo,
  type Sexo,
} from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Aviso, CampoTexto, SelectorSegmentado } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { EditorMetas } from "@/componentes/nutricion/EditorMetas";
import { ConPie, OpcionTarjeta, Pasos, useTextoGrande } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useMetasDeHoy, usePerfilParaMetas } from "@/estado/metas";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { enmascararFecha, fechaTipeadaAIso, hoyIso } from "@/lib/fecha";
import { calcularMetasDelCuestionario, leerDatos, valoresIniciales, type CampoDatos, type DatosPersonales } from "@/lib/formulario-metas";
import type { MetaDeLaApp, PerfilParaMetas } from "@/lib/metas";
import { useApariencia } from "@/tema/apariencia";

/**
 * Cuestionario de objetivos (C-22, D1-A): tus datos → actividad → objetivo → "Tus metas".
 * Sexo, fecha y altura salen del perfil (D2); la fecha guardada no se edita (D6).
 */

const isoATipeada = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function Encabezado({ paso, titulo, sub }: { paso: number; titulo: string; sub?: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ gap: tokens.space3 }}>
      <Pasos paso={paso} total={3} />
      <View style={{ gap: tokens.space1 }}>
        <Texto tamanio="xs" tono="muted" peso="semibold" mayusculas>{t("objetivosNutricion.paso", { n: paso })}</Texto>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{titulo}</Texto>
        {sub ? <Texto tono="muted">{sub}</Texto> : null}
      </View>
    </View>
  );
}

export default function Objetivos() {
  const { tokens } = useApariencia();
  const perfil = usePerfilParaMetas();
  const { configuracion, cargando } = useMetasDeHoy();
  if (perfil.isPending || cargando) {
    return (
      <PantallaEjercicios>
        <BarraNavegacion titulo={t("objetivosNutricion.titulo")} respaldo="/nutricion" />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("nutricion.cargando")} />
        </View>
      </PantallaEjercicios>
    );
  }
  return <Cuestionario perfil={perfil.data ?? SIN_PERFIL} configuracion={configuracion} />;
}

const SIN_PERFIL: PerfilParaMetas = { sexo: null, fechaNacimiento: null, alturaCm: null };

/** Arranca con lo del perfil y la meta anterior (D2): el estado inicial se arma una sola vez. */
function Cuestionario({ perfil, configuracion }: { perfil: PerfilParaMetas; configuracion: MetaDeLaApp[] }) {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  const hoy = hoyIso();
  const { preferencias } = usePreferencias();
  const unidad = preferencias.unidadPeso;
  const anterior = configuracion[0] ?? null;
  const previos = anterior?.parametros ?? null;

  const [paso, setPaso] = useState(1);
  const [sexo, setSexo] = useState<Sexo | null>(perfil.sexo ?? previos?.sexo ?? null);
  const [fechaTipeada, setFechaTipeada] = useState("");
  const [altura, setAltura] = useState(() => {
    const cm = perfil.alturaCm ?? previos?.alturaCm ?? null;
    return cm === null ? "" : String(cm);
  });
  const [peso, setPeso] = useState(() => (previos ? String(mostrarPeso(previos.pesoKg, unidad)).replace(".", ",") : ""));
  const [actividad, setActividad] = useState<NivelActividad>(previos?.nivelActividad ?? "ligero");
  const [objetivoElegido, setObjetivo] = useState<Objetivo>(anterior?.objetivo ?? "mantener");
  const [errores, setErrores] = useState<Partial<Record<CampoDatos, true>>>({});
  const [datos, setDatos] = useState<DatosPersonales | null>(null);

  const fechaDelPerfil = perfil.fechaNacimiento;
  const fechaNacimiento = fechaDelPerfil ?? fechaTipeadaAIso(fechaTipeada);
  const edad = fechaNacimiento && fechaNacimiento <= hoy ? calcularEdad(fechaNacimiento, hoy) : null;
  const menor = edad !== null && edad < MAYORIA_DE_EDAD;
  // RN-NU-08: un menor no puede quedar con "Bajar grasa" (D6).
  const objetivo: Objetivo = menor && objetivoElegido === "bajar_grasa" ? "mantener" : objetivoElegido;
  const resultado = paso === 4 && datos ? calcularMetasDelCuestionario(datos, actividad, objetivo, hoy) : null;

  const siguienteDatos = () => {
    const r = leerDatos({ sexo, fechaNacimiento, alturaCm: altura, peso }, unidad, hoy);
    if (!r.ok) {
      setErrores(r.errores);
      return;
    }
    setErrores({});
    setDatos(r.datos);
    setPaso(2);
  };

  const atras = () => (paso > 1 ? setPaso(paso - 1) : volver("/nutricion"));
  const titulo = paso === 4 ? t("metas.titulo") : t("objetivosNutricion.titulo");
  const izquierda =
    paso === 1 ? undefined : <BotonIcono icono="chevron-left" etiqueta={t("objetivosNutricion.atras")} onPress={atras} testID="paso-atras" />;

  const errorFecha = errores.fechaNacimiento
    ? fechaNacimiento === null && fechaTipeada.trim() === ""
      ? t("objetivosNutricion.errores.faltaFecha")
      : t("objetivosNutricion.errores.fecha")
    : undefined;

  return (
    <PantallaEjercicios testID="pantalla-objetivos">
      <BarraNavegacion titulo={titulo} izquierda={izquierda} respaldo="/nutricion" />
      {paso === 1 ? (
        <ConPie pie={<Boton etiqueta={t("objetivosNutricion.siguiente")} grande onPress={siguienteDatos} testID="siguiente" />}>
          <Encabezado paso={1} titulo={t("objetivosNutricion.datosTitulo")} />
          {/* RN-PV-06 (C-26): el aviso de salud, antes de pedir los datos. */}
          <Aviso texto={t("legal.avisoSalud")} testID="aviso-salud" />
          <View style={{ gap: tokens.space2 }}>
            <Texto tamanio="sm" peso="medium">{t("objetivosNutricion.sexo")}</Texto>
            <SelectorSegmentado<Sexo | "">
              etiqueta={t("objetivosNutricion.sexo")}
              opciones={SEXOS.map((s) => ({
                valor: s,
                etiqueta: s === "otro" ? t("objetivosNutricion.sexoOtro") : etiquetas.sexo[s],
                etiquetaAccesible: etiquetas.sexo[s],
              }))}
              seleccionado={sexo ?? ""}
              onCambio={(s) => {
                if (s) setSexo(s);
                setErrores((e) => ({ ...e, sexo: undefined }));
              }}
            />
            {errores.sexo ? <Texto tamanio="xs" tono="peligro">{t("objetivosNutricion.errores.faltaSexo")}</Texto> : null}
          </View>
          {fechaDelPerfil ? (
            <CampoTexto
              etiqueta={t("objetivosNutricion.fechaNacimiento")}
              value={isoATipeada(fechaDelPerfil)}
              editable={false}
              ayuda={t("objetivosNutricion.fechaDelPerfil")}
              accesorio={edad !== null ? <Texto tamanio="sm" tono="muted">{t("objetivosNutricion.edad", { n: edad })}</Texto> : undefined}
              testID="campo-fecha"
            />
          ) : (
            <CampoTexto
              etiqueta={t("objetivosNutricion.fechaNacimiento")}
              value={fechaTipeada}
              onChangeText={(v) => {
                setFechaTipeada(enmascararFecha(v));
                setErrores((e) => ({ ...e, fechaNacimiento: undefined }));
              }}
              placeholder={t("objetivosNutricion.fechaPlaceholder")}
              keyboardType="number-pad"
              error={errorFecha}
              ayuda={t("objetivosNutricion.fechaAyuda")}
              testID="campo-fecha"
            />
          )}
          <View style={{ flexDirection: grande ? "column" : "row", gap: tokens.space3 }}>
            <View style={{ flex: grande ? undefined : 1 }}>
              <CampoTexto
                etiqueta={t("objetivosNutricion.altura")}
                value={altura}
                onChangeText={(v) => {
                  setAltura(v);
                  setErrores((e) => ({ ...e, alturaCm: undefined }));
                }}
                keyboardType="number-pad"
                error={errores.alturaCm ? t("objetivosNutricion.errores.altura") : undefined}
                accesorio={<Texto tamanio="sm" tono="muted">cm</Texto>}
                testID="campo-altura"
              />
            </View>
            <View style={{ flex: grande ? undefined : 1 }}>
              <CampoTexto
                etiqueta={t("objetivosNutricion.peso")}
                value={peso}
                onChangeText={(v) => {
                  setPeso(v);
                  setErrores((e) => ({ ...e, peso: undefined }));
                }}
                keyboardType="decimal-pad"
                error={errores.peso ? t(unidad === "lb" ? "objetivosNutricion.errores.pesoLb" : "objetivosNutricion.errores.pesoKg") : undefined}
                ayuda={unidad === "lb" ? t("objetivosNutricion.usasLibras") : undefined}
                accesorio={<Texto tamanio="sm" tono="muted">{t(`unidades.${unidad}`)}</Texto>}
                testID="campo-peso"
              />
            </View>
          </View>
        </ConPie>
      ) : paso === 2 ? (
        <ConPie pie={<Boton etiqueta={t("objetivosNutricion.siguiente")} grande onPress={() => setPaso(3)} testID="siguiente" />}>
          <Encabezado paso={2} titulo={t("objetivosNutricion.actividadTitulo")} sub={t("objetivosNutricion.actividadSub")} />
          <View accessibilityRole="radiogroup" style={{ gap: tokens.space2 }}>
            {NIVELES_ACTIVIDAD.map((n) => (
              <OpcionTarjeta
                key={n}
                titulo={t(`objetivosNutricion.actividadNombre.${n}`)}
                detalle={t(`objetivosNutricion.actividad.${n}`)}
                elegida={actividad === n}
                onPress={() => setActividad(n)}
                testID={`actividad-${n}`}
              />
            ))}
          </View>
        </ConPie>
      ) : paso === 3 ? (
        <ConPie pie={<Boton etiqueta={t("objetivosNutricion.verMetas")} grande onPress={() => setPaso(4)} testID="ver-metas" />}>
          <Encabezado paso={3} titulo={t("objetivosNutricion.objetivoTitulo")} />
          <View accessibilityRole="radiogroup" style={{ gap: tokens.space2 }}>
            {OBJETIVOS.map((o) => {
              const bloqueado = o === "bajar_grasa" && menor;
              return (
                <OpcionTarjeta
                  key={o}
                  titulo={etiquetas.objetivo[o]}
                  detalle={bloqueado ? t("objetivosNutricion.menorBajarGrasa") : t(`objetivosNutricion.objetivo.${o}`)}
                  elegida={objetivo === o}
                  deshabilitada={bloqueado}
                  onPress={() => setObjetivo(o)}
                  testID={`objetivo-${o}`}
                />
              );
            })}
          </View>
        </ConPie>
      ) : resultado && datos ? (
        <EditorMetas
          inicial={valoresIniciales(configuracion, resultado.metas)}
          calculadas={resultado.metas}
          parametros={resultado.parametros}
          objetivo={objetivo}
          editadaAntes={false}
          perfil={{ sexo: datos.sexo, alturaCm: datos.alturaCm, fechaNacimiento: datos.fechaNacimiento }}
          onVolverACalcular={() => setPaso(1)}
          onGuardado={() => router.dismissTo("/nutricion")}
        />
      ) : null}
    </PantallaEjercicios>
  );
}
