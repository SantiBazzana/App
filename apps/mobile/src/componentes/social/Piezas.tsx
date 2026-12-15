import { MaterialCommunityIcons } from "@expo/vector-icons";
import { esClaveLogro, mostrarPeso, type DatosEntrenamiento, type DatosLogro, type UnidadPeso } from "@app/shared";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Aviso, EstadoVacio, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { nombreDeLogro } from "@/lib/desafios";
import { Texto } from "@/componentes/Texto";
import { SinConexionSocial } from "@/estado/social";
import { t } from "@/i18n/t";
import { textoDeErrorSocial } from "@/lib/social";
import { useApariencia } from "@/tema/apariencia";

const numero = new Intl.NumberFormat("es-AR");
const corta = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", timeZone: "UTC" });
const fechaCorta = (iso: string) => corta.format(new Date(`${iso}T00:00:00Z`));

export function Inicial({ alias, grande }: { alias: string; grande?: boolean }) {
  const { tokens } = useApariencia();
  const lado = grande ? tokens.space12 + tokens.space6 : tokens.space8 + tokens.space2;
  return (
    <View
      style={{ width: lado, height: lado, borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccent, alignItems: "center", justifyContent: "center" }}
    >
      <Texto peso="bold" tono="sobreAcento" tamanio={grande ? "2xl" : "md"}>
        {alias.slice(0, 1).toUpperCase()}
      </Texto>
    </View>
  );
}

export function FilaPerfil({ alias, derecha, children }: { alias: string; derecha?: ReactNode; children?: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchMin }}>
      <Inicial alias={alias} />
      <View style={{ flex: 1 }}>
        <Texto peso="semibold">{alias}</Texto>
        {children}
      </View>
      {derecha}
    </View>
  );
}

export function Cifras({ valores }: { valores: readonly (readonly [string, string])[] }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", gap: tokens.space2 }}>
      {valores.map(([valor, etiqueta]) => (
        <View key={etiqueta} accessible accessibilityLabel={`${valor} ${etiqueta}`} style={{ flex: 1, alignItems: "center" }}>
          <Texto tamanio="lg" peso="bold">{valor}</Texto>
          <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
        </View>
      ))}
    </View>
  );
}

export type Contenido = { tipo: "logro"; datos: DatosLogro } | { tipo: "entrenamiento"; datos: DatosEntrenamiento };

/** La tarjeta del feed y de la vista previa: exactamente los campos cerrados de la publicación. */
export function TarjetaPublicacion({
  alias,
  cuando,
  unidad,
  contenido,
  children,
  testID,
}: {
  alias: string;
  cuando?: string;
  unidad: UnidadPeso;
  contenido: Contenido;
  children?: ReactNode;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <Tarjeta testID={testID} style={{ gap: tokens.space3 }}>
      <FilaPerfil alias={alias} derecha={cuando ? <Texto tamanio="sm" tono="muted">{cuando}</Texto> : undefined} />
      {contenido.tipo === "logro" ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
          <MaterialCommunityIcons name="medal-outline" size={28} color={tokens.brandAccentText} />
          <View style={{ flex: 1 }}>
            <Texto peso="semibold">{esClaveLogro(contenido.datos.clave) ? nombreDeLogro({ clave: contenido.datos.clave }) : t("social.logro")}</Texto>
            <Texto tamanio="sm" tono="muted">{t("social.logroGanado", { fecha: fechaCorta(contenido.datos.ganadoEl) })}</Texto>
          </View>
        </View>
      ) : (
        <>
          <Texto peso="semibold">
            {t("social.entreno", { min: Math.round(contenido.datos.duracionS / 60), fecha: fechaCorta(contenido.datos.fecha) })}
          </Texto>
          <Cifras
            valores={[
              [String(contenido.datos.ejercicios), t("social.ejercicios")],
              [String(contenido.datos.series), t("social.series")],
              [`${numero.format(Math.round(mostrarPeso(contenido.datos.volumenKg, unidad)))} ${t(`unidades.${unidad}`)}`, t("social.volumen")],
            ]}
          />
          {contenido.datos.records > 0 ? (
            <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1 }}>
              <MaterialCommunityIcons name="trophy-outline" size={16} color={tokens.brandAccentText} />
              <Texto tamanio="sm" tono="muted">
                {contenido.datos.records === 1 ? t("social.unRecord") : t("social.records", { n: contenido.datos.records })}
              </Texto>
            </View>
          ) : null}
        </>
      )}
      {children}
    </Tarjeta>
  );
}

/** Cargando, sin conexión o error de una lectura social. */
export function EstadoLectura({ consulta }: { consulta: { isPending: boolean; error: unknown; refetch: () => unknown } }) {
  const { tokens } = useApariencia();
  if (consulta.error instanceof SinConexionSocial) {
    return (
      <EstadoVacio
        icono={<MaterialCommunityIcons name="wifi-off" size={36} color={tokens.colorTextMuted} />}
        titulo={t("social.sinConexionTitulo")}
        texto={t("social.sinConexionTexto")}
      >
        <Boton etiqueta={t("social.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
      </EstadoVacio>
    );
  }
  if (consulta.error) {
    return (
      <View style={{ gap: tokens.space2 }}>
        <Aviso tono="error" texto={textoDeErrorSocial(consulta.error)} testID="error-social" />
        <Boton etiqueta={t("social.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
      </View>
    );
  }
  return consulta.isPending ? <Texto tono="muted">{t("social.cargando")}</Texto> : null;
}
