import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  camposConError,
  ejercicioPersonalizadoSchema,
  EQUIPAMIENTOS,
  etiquetas,
  MAX_TEXTO_EJERCICIO,
  MUSCULOS,
  TIPOS_EJERCICIO,
  type Equipamiento,
  type Musculo,
  type TipoEjercicio,
} from "@app/shared";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { useContextoEjercicios, useMutacionesEjercicio, useUrlFoto } from "@/estado/ejercicios";
import { t } from "@/i18n/t";
import { codigoDeError, subirFoto, type CodigoErrorEjercicio, type Ejercicio } from "@/lib/ejercicios";
import { useApariencia } from "@/tema/apariencia";
import { Boton } from "./Boton";
import { BarraNavegacion, ChipOpcion, FilaOpcion, Hoja, PantallaEjercicios, volver } from "./Ejercicios";
import { Texto } from "./Texto";

type FotoNueva = { uri: string; width: number; height: number };
type Selector = "equipamiento" | "primario" | "tipo" | "secundarios" | "foto" | null;

interface Estado {
  nombre: string;
  equipamiento: Equipamiento | null;
  musculoPrimario: Musculo | null;
  tipo: TipoEjercicio | null;
  musculosSecundarios: Musculo[];
  instrucciones: string;
  erroresComunes: string;
}

/** "Guardar" se habilita con los obligatorios completos (D5). */
export function obligatoriosCompletos(e: Estado): boolean {
  return e.nombre.trim().length > 0 && !!e.equipamiento && !!e.musculoPrimario && !!e.tipo;
}

function CampoSelector({ etiqueta, valor, placeholder, onPress, testID }: { etiqueta: string; valor?: string; placeholder: string; onPress: () => void; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ gap: tokens.space1 }}>
      <Texto tamanio="sm" peso="medium">{etiqueta}</Texto>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${etiqueta}: ${valor ?? placeholder}`}
        onPress={onPress}
        testID={testID}
        style={{
          flexDirection: "row",
          alignItems: "center",
          minHeight: tokens.touchMin,
          paddingHorizontal: tokens.space4,
          borderRadius: tokens.radiusMd,
          borderWidth: 1,
          borderColor: tokens.colorBorder,
          backgroundColor: tokens.colorSurface2,
        }}
      >
        <Texto tono={valor ? "normal" : "subtle"} style={{ flex: 1 }} numberOfLines={1}>{valor ?? placeholder}</Texto>
        <MaterialCommunityIcons name="chevron-down" size={20} color={tokens.colorTextMuted} />
      </Pressable>
    </View>
  );
}

export function FormularioEjercicio({ original, nombreInicial }: { original?: Ejercicio; nombreInicial?: string }) {
  const { tokens } = useApariencia();
  const { gimnasioId, usuarioId, soloLectura } = useContextoEjercicios();
  const { crear, editar } = useMutacionesEjercicio();
  const [estado, setEstado] = useState<Estado>({
    nombre: original?.nombre ?? nombreInicial ?? "",
    equipamiento: original?.equipamiento ?? null,
    musculoPrimario: original?.musculoPrimario ?? null,
    tipo: original?.tipo ?? null,
    musculosSecundarios: original?.musculosSecundarios ?? [],
    instrucciones: original?.instrucciones ?? "",
    erroresComunes: original?.erroresComunes ?? "",
  });
  const [fotoNueva, setFotoNueva] = useState<FotoNueva | null>(null);
  const [mediaPath, setMediaPath] = useState<string | null>(original?.mediaPath ?? null);
  const [selector, setSelector] = useState<Selector>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [errorNombre, setErrorNombre] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const urlActual = useUrlFoto(fotoNueva ? null : mediaPath);

  const cambiar = <K extends keyof Estado>(campo: K, valor: Estado[K]) => {
    setEstado((e) => ({ ...e, [campo]: valor }));
    setErrores((lista) => lista.filter((c) => c !== campo));
    if (campo === "nombre") setErrorNombre(null);
  };
  const elegirPrimario = (m: Musculo) => {
    // Al cambiar el primario se lo quita de los secundarios (D5).
    setEstado((e) => ({ ...e, musculoPrimario: m, musculosSecundarios: e.musculosSecundarios.filter((s) => s !== m) }));
    setSelector(null);
  };
  const alternarSecundario = (m: Musculo) =>
    setEstado((e) => ({
      ...e,
      musculosSecundarios: e.musculosSecundarios.includes(m) ? e.musculosSecundarios.filter((s) => s !== m) : MUSCULOS.filter((x) => x === m || e.musculosSecundarios.includes(x)),
    }));

  const elegirFoto = async (origen: "galeria" | "camara") => {
    setSelector(null);
    const permiso = origen === "camara" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setErrorGeneral(t("formEjercicio.sinPermisoFoto"));
      return;
    }
    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
    const r = origen === "camara" ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
    const asset = r.canceled ? null : r.assets[0];
    if (asset) setFotoNueva({ uri: asset.uri, width: asset.width, height: asset.height });
  };

  const guardar = async () => {
    setErrorGeneral(null);
    const r = ejercicioPersonalizadoSchema.safeParse({
      ...estado,
      equipamiento: estado.equipamiento ?? undefined,
      musculoPrimario: estado.musculoPrimario ?? undefined,
      tipo: estado.tipo ?? undefined,
    });
    if (!r.success) {
      setErrores(camposConError(r));
      return;
    }
    if (!gimnasioId || !usuarioId) return;
    setGuardando(true);
    let ruta = mediaPath;
    try {
      if (fotoNueva) {
        try {
          ruta = await subirFoto(gimnasioId, usuarioId, fotoNueva);
        } catch {
          setErrorGeneral(t("formEjercicio.errores.FOTO"));
          return;
        }
      }
      if (original) {
        await editar.mutateAsync({ id: original.id, datos: r.data, mediaPath: ruta, mediaPathAnterior: original.mediaPath });
        volver(`/ejercicios/${original.id}`);
      } else {
        const id = await crear.mutateAsync({ datos: r.data, mediaPath: ruta });
        router.replace(`/ejercicios/${id}`);
      }
    } catch (e) {
      const codigo: CodigoErrorEjercicio = codigoDeError(e);
      if (codigo === "NOMBRE_REPETIDO") setErrorNombre(t("formEjercicio.errores.NOMBRE_REPETIDO"));
      else setErrorGeneral(t(`formEjercicio.errores.${codigo}`));
    } finally {
      setGuardando(false);
    }
  };

  const errorDe = (campo: string) => (errores.includes(campo) ? " " : undefined);
  const largo = t("formEjercicio.largoMaximo", { n: MAX_TEXTO_EJERCICIO });
  const vistaFoto = fotoNueva?.uri ?? urlActual.data ?? null;
  const puedeGuardar = obligatoriosCompletos(estado) && !guardando && !soloLectura;

  return (
    <PantallaEjercicios testID="formulario-ejercicio">
      <BarraNavegacion
        titulo={original ? t("formEjercicio.editar") : t("formEjercicio.nuevo")}
        izquierda={
          <Pressable accessibilityRole="button" accessibilityLabel={t("formEjercicio.cancelar")} onPress={() => volver(original ? `/ejercicios/${original.id}` : "/ejercicios")} style={{ minHeight: tokens.touchMin, justifyContent: "center", paddingHorizontal: tokens.space2 }}>
            <Texto tono="muted">{t("formEjercicio.cancelar")}</Texto>
          </Pressable>
        }
        derecha={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={guardando ? t("formEjercicio.guardando") : t("formEjercicio.guardar")}
            accessibilityState={{ disabled: !puedeGuardar, busy: guardando }}
            disabled={!puedeGuardar}
            onPress={() => void guardar()}
            testID="guardar"
            style={{ minHeight: tokens.touchMin, justifyContent: "center", paddingHorizontal: tokens.space2, opacity: puedeGuardar ? 1 : 0.45 }}
          >
            <Texto peso="bold" tono="acento">{guardando ? t("formEjercicio.guardando") : t("formEjercicio.guardar")}</Texto>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }} keyboardShouldPersistTaps="handled">
        {errorGeneral ? <Aviso tono="error" texto={errorGeneral} testID="error-formulario" /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={vistaFoto ? t("formEjercicio.cambiarFoto") : t("formEjercicio.agregarFoto")}
          onPress={() => setSelector("foto")}
          testID="foto"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.space3,
            minHeight: tokens.touchPrimary,
            padding: tokens.space2,
            borderRadius: tokens.radiusLg,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: tokens.colorBorderStrong,
          }}
        >
          {vistaFoto ? (
            <Image source={{ uri: vistaFoto }} style={{ width: 56, height: 56, borderRadius: tokens.radiusMd }} contentFit="cover" />
          ) : (
            <View style={{ width: 56, height: 56, borderRadius: tokens.radiusMd, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
              <MaterialCommunityIcons name="camera-outline" size={24} color={tokens.brandAccentText} />
            </View>
          )}
          <Texto peso="semibold" style={{ flex: 1 }}>{vistaFoto ? t("formEjercicio.cambiarFoto") : t("formEjercicio.agregarFoto")}</Texto>
          <Texto tamanio="sm" tono="muted">{t("formEjercicio.opcional")}</Texto>
        </Pressable>
        <CampoTexto
          etiqueta={t("formEjercicio.nombre")}
          placeholder={t("formEjercicio.nombreEjemplo")}
          value={estado.nombre}
          onChangeText={(v) => cambiar("nombre", v)}
          maxLength={80}
          error={errorNombre ?? errorDe("nombre")}
          testID="campo-nombre"
        />
        <CampoSelector
          etiqueta={t("formEjercicio.equipamiento")}
          valor={estado.equipamiento ? etiquetas.equipamiento[estado.equipamiento] : undefined}
          placeholder={t("formEjercicio.elegi")}
          onPress={() => setSelector("equipamiento")}
          testID="campo-equipamiento"
        />
        <CampoSelector
          etiqueta={t("formEjercicio.musculoPrimario")}
          valor={estado.musculoPrimario ? etiquetas.musculo[estado.musculoPrimario] : undefined}
          placeholder={t("formEjercicio.elegi")}
          onPress={() => setSelector("primario")}
          testID="campo-primario"
        />
        <CampoSelector
          etiqueta={t("formEjercicio.tipo")}
          valor={estado.tipo ? etiquetas.tipoEjercicio[estado.tipo] : undefined}
          placeholder={t("formEjercicio.tipoAyuda")}
          onPress={() => setSelector("tipo")}
          testID="campo-tipo"
        />
        <CampoSelector
          etiqueta={t("formEjercicio.secundarios")}
          valor={estado.musculosSecundarios.length ? estado.musculosSecundarios.map((m) => etiquetas.musculo[m]).join(", ") : undefined}
          placeholder={t("formEjercicio.secundariosAyuda")}
          onPress={() => setSelector("secundarios")}
          testID="campo-secundarios"
        />
        <CampoTexto
          etiqueta={t("formEjercicio.instrucciones")}
          placeholder={t("formEjercicio.instruccionesEjemplo")}
          value={estado.instrucciones}
          onChangeText={(v) => cambiar("instrucciones", v)}
          multiline
          maxLength={MAX_TEXTO_EJERCICIO}
          ayuda={largo}
          error={errores.includes("instrucciones") ? largo : undefined}
          style={{ minHeight: 96, paddingTop: tokens.space3, textAlignVertical: "top" }}
        />
        <CampoTexto
          etiqueta={t("formEjercicio.erroresComunes")}
          placeholder={t("formEjercicio.erroresComunesEjemplo")}
          value={estado.erroresComunes}
          onChangeText={(v) => cambiar("erroresComunes", v)}
          multiline
          maxLength={MAX_TEXTO_EJERCICIO}
          error={errores.includes("erroresComunes") ? largo : undefined}
          style={{ minHeight: 96, paddingTop: tokens.space3, textAlignVertical: "top" }}
        />
      </ScrollView>

      <Hoja visible={selector === "equipamiento"} onCerrar={() => setSelector(null)} titulo={t("formEjercicio.equipamiento")}>
        {EQUIPAMIENTOS.map((e) => (
          <FilaOpcion key={e} titulo={etiquetas.equipamiento[e]} elegido={estado.equipamiento === e} onPress={() => { cambiar("equipamiento", e); setSelector(null); }} />
        ))}
      </Hoja>
      <Hoja visible={selector === "primario"} onCerrar={() => setSelector(null)} titulo={t("formEjercicio.musculoPrimario")}>
        {MUSCULOS.map((m) => (
          <FilaOpcion key={m} titulo={etiquetas.musculo[m]} elegido={estado.musculoPrimario === m} onPress={() => elegirPrimario(m)} />
        ))}
      </Hoja>
      <Hoja visible={selector === "tipo"} onCerrar={() => setSelector(null)} titulo={t("formEjercicio.tipo")} testID="hoja-tipo">
        {TIPOS_EJERCICIO.map((tipo) => (
          <FilaOpcion
            key={tipo}
            titulo={etiquetas.tipoEjercicio[tipo]}
            detalle={etiquetas.registroTipoEjercicio[tipo]}
            elegido={estado.tipo === tipo}
            onPress={() => { cambiar("tipo", tipo); setSelector(null); }}
          />
        ))}
      </Hoja>
      <Hoja
        visible={selector === "secundarios"}
        onCerrar={() => setSelector(null)}
        titulo={t("formEjercicio.secundarios")}
        pie={<Boton etiqueta={t("formEjercicio.listo")} onPress={() => setSelector(null)} />}
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
          {MUSCULOS.filter((m) => m !== estado.musculoPrimario).map((m) => (
            <ChipOpcion key={m} texto={etiquetas.musculo[m]} elegido={estado.musculosSecundarios.includes(m)} onPress={() => alternarSecundario(m)} />
          ))}
        </View>
      </Hoja>
      <Hoja
        visible={selector === "foto"}
        onCerrar={() => setSelector(null)}
        pie={<Boton etiqueta={t("formEjercicio.cancelar")} variante="secundario" onPress={() => setSelector(null)} />}
      >
        <FilaOpcion titulo={t("formEjercicio.galeria")} elegido={false} onPress={() => void elegirFoto("galeria")} />
        {Platform.OS !== "web" ? <FilaOpcion titulo={t("formEjercicio.camara")} elegido={false} onPress={() => void elegirFoto("camara")} /> : null}
        {vistaFoto ? (
          <FilaOpcion
            titulo={t("formEjercicio.quitarFoto")}
            elegido={false}
            onPress={() => {
              setFotoNueva(null);
              setMediaPath(null);
              setSelector(null);
            }}
          />
        ) : null}
      </Hoja>
    </PantallaEjercicios>
  );
}
