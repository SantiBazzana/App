import { etiquetas } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Aviso, CampoTexto, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { ConPie, useTextoGrande } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAgregar } from "@/estado/diario";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { paramsDelMomento } from "@/lib/diario";
import { useApariencia } from "@/tema/apariencia";

/** Carga rápida (C-23, D5, mockup 9): nombre y kcal obligatorios; los macros vacíos cuentan como 0. */

const numero = (texto: string): number | null => {
  if (!texto.trim()) return null;
  const n = Number(texto.replace(",", ".").trim());
  return Number.isFinite(n) ? n : NaN;
};

type Errores = Partial<Record<"nombre" | "kcal" | "proteinas" | "carbohidratos" | "grasas", string>>;

export default function CargaRapida() {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  const params = useLocalSearchParams<{ fecha?: string; momento?: string; nombre?: string }>();
  const { fecha, momento } = paramsDelMomento(params);
  const conectado = useHayRed();
  const agregar = useAgregar(fecha, momento);
  const [campos, setCampos] = useState({ nombre: typeof params.nombre === "string" ? params.nombre : "", kcal: "", proteinas: "", carbohidratos: "", grasas: "" });
  const [errores, setErrores] = useState<Errores>({});
  const [error, setError] = useState<string | null>(null);

  const cambiar = (campo: keyof typeof campos) => (v: string) => {
    setCampos((c) => ({ ...c, [campo]: v }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  const guardar = async () => {
    setError(null);
    const nombre = campos.nombre.trim();
    const kcal = numero(campos.kcal);
    const macros = { proteinas: numero(campos.proteinas), carbohidratos: numero(campos.carbohidratos), grasas: numero(campos.grasas) };
    const e: Errores = {};
    if (nombre.length < 1 || nombre.length > 120) e.nombre = t("diario.errorNombre");
    if (kcal === null || Number.isNaN(kcal) || kcal < 0 || kcal > 20000) e.kcal = t("diario.errorKcal");
    for (const [k, v] of Object.entries(macros) as [keyof typeof macros, number | null][]) {
      if (v !== null && (Number.isNaN(v) || v < 0 || v > 2000)) e[k] = t("diario.errorMacro");
    }
    setErrores(e);
    if (Object.keys(e).length) return;
    const r = await agregar.mutateAsync({
      nombre,
      kcal: kcal!,
      ...(macros.proteinas !== null ? { proteinas: macros.proteinas } : {}),
      ...(macros.carbohidratos !== null ? { carbohidratos: macros.carbohidratos } : {}),
      ...(macros.grasas !== null ? { grasas: macros.grasas } : {}),
    });
    if (r.ok) router.dismissTo("/nutricion");
    else setError(r.mensaje);
  };

  const macro = (campo: "proteinas" | "carbohidratos" | "grasas", etiqueta: string) => (
    <View style={{ flex: grande ? undefined : 1, minWidth: 0 }}>
      <CampoTexto
        etiqueta={etiqueta}
        testID={`campo-${campo}`}
        value={campos[campo]}
        onChangeText={cambiar(campo)}
        keyboardType="decimal-pad"
        placeholder="0"
        accesorio={<Texto tamanio="sm" tono="muted">g</Texto>}
        error={errores[campo]}
      />
    </View>
  );

  return (
    <PantallaEjercicios testID="pantalla-carga-rapida">
      <BarraNavegacion titulo={t("diario.cargaRapida")} respaldo="/nutricion" />
      <ConPie
        pie={
          <>
            <Boton
              etiqueta={t("diario.agregarA", { momento: etiquetas.momentoComida[momento] })}
              etiquetaCargando={t("diario.guardando")}
              cargando={agregar.isPending}
              grande
              disabled={!conectado}
              onPress={() => void guardar()}
              testID="guardar-rapida"
            />
            {!conectado ? <Boton etiqueta={t("diario.reintentar")} variante="fantasma" onPress={() => void guardar()} /> : null}
          </>
        }
      >
        {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} testID="sin-conexion" /> : null}
        {error ? <Aviso tono="error" titulo={t("diario.errorGuardarTitulo")} texto={error} testID="error-guardar" /> : null}
        <Texto tamanio="sm" tono="muted">{t("diario.cargaRapidaTexto")}</Texto>
        <CampoTexto etiqueta={t("diario.nombre")} testID="campo-nombre" value={campos.nombre} onChangeText={cambiar("nombre")} maxLength={120} error={errores.nombre} />
        <CampoTexto
          etiqueta={t("diario.calorias")}
          testID="campo-kcal"
          value={campos.kcal}
          onChangeText={cambiar("kcal")}
          keyboardType="number-pad"
          accesorio={<Texto tamanio="sm" tono="muted">{t("nutricion.kcal")}</Texto>}
          error={errores.kcal}
        />
        <EtiquetaSeccion>{t("diario.opcional")}</EtiquetaSeccion>
        <View style={{ flexDirection: grande ? "column" : "row", gap: tokens.space3 }}>
          {macro("proteinas", t("diario.proteinas"))}
          {macro("carbohidratos", t("diario.carbos"))}
          {macro("grasas", t("diario.grasas"))}
        </View>
      </ConPie>
    </PantallaEjercicios>
  );
}
