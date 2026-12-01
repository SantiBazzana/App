import { etiquetas } from "@app/shared";
import { router } from "expo-router";
import { View } from "react-native";
import { Chip, EtiquetaSeccion, FilaLista, Lista, SelectorSegmentado } from "@/componentes/Basicos";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { useCadenaActiva } from "@/estado/cadena-activa";
import { usePreferencias } from "@/estado/preferencias";
import { useSesion } from "@/estado/sesion";
import { t } from "@/i18n/t";
import { useApariencia, type EscalaTexto } from "@/tema/apariencia";

const ESCALAS = [
  { valor: 0.9, etiqueta: t("perfil.tamanos.chico"), etiquetaAccesible: t("perfil.tamanosAccesibles.chico") },
  { valor: 1, etiqueta: t("perfil.tamanos.normal"), etiquetaAccesible: t("perfil.tamanosAccesibles.normal") },
  { valor: 1.15, etiqueta: t("perfil.tamanos.grande"), etiquetaAccesible: t("perfil.tamanosAccesibles.grande") },
  { valor: 1.3, etiqueta: t("perfil.tamanos.muyGrande"), etiquetaAccesible: t("perfil.tamanosAccesibles.muyGrande") },
] as const satisfies readonly { valor: EscalaTexto; etiqueta: string; etiquetaAccesible: string }[];

function iniciales(nombre: string | null, apellido: string | null): string {
  return `${nombre?.[0] ?? ""}${apellido?.[0] ?? ""}`.toUpperCase() || "·";
}

export default function Perfil() {
  const { tokens } = useApariencia();
  const { sesion, cerrarSesion } = useSesion();
  const { preferencias, perfil, cambiar } = usePreferencias();
  const { cadenas, activa } = useCadenaActiva();

  return (
    <Pantalla conCadena={false}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space4 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: tokens.brandAccent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Texto tamanio="xl" peso="bold" tono="sobreAcento">{iniciales(perfil.nombre, perfil.apellido)}</Texto>
        </View>
        <View style={{ flexShrink: 1 }}>
          <Texto tamanio="xl" peso="bold">{[perfil.nombre, perfil.apellido].filter(Boolean).join(" ")}</Texto>
          <Texto tamanio="sm" tono="muted">{sesion?.user.email ?? ""}</Texto>
        </View>
      </View>

      <EtiquetaSeccion>{t("perfil.miGimnasio")}</EtiquetaSeccion>
      <Lista>
        {activa ? (
          <>
            <FilaLista
              primera
              titulo={activa.nombre}
              subtitulo={activa.roles.map((r) => etiquetas.rol[r]).join(" · ")}
              valor={cadenas.length > 1 ? t("perfil.cambiarGimnasio") : undefined}
              onPress={cadenas.length > 1 ? () => router.push("/cambiar-gimnasio") : undefined}
              testID="fila-cadena"
            />
            <FilaLista
              apilado
              titulo={t("perfil.misSedes")}
              derecha={
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }} testID="sedes">
                  {activa.sedes.length > 0
                    ? activa.sedes.map((s) => <Chip key={s.id} texto={s.nombre} acento />)
                    : <Chip texto={t("perfil.sinSedes")} />}
                </View>
              }
            />
          </>
        ) : (
          <FilaLista primera titulo={t("perfil.sinGimnasio")} />
        )}
      </Lista>

      <EtiquetaSeccion>{t("perfil.preferencias")}</EtiquetaSeccion>
      <Lista>
        <FilaLista
          primera
          titulo={t("perfil.unidadPeso")}
          derecha={
            <SelectorSegmentado
              etiqueta={t("perfil.unidadPeso")}
              opciones={[
                { valor: "kg", etiqueta: t("unidades.kg") },
                { valor: "lb", etiqueta: t("unidades.lb") },
              ]}
              seleccionado={preferencias.unidadPeso}
              onCambio={(unidadPeso) => cambiar({ unidadPeso })}
            />
          }
        />
        <FilaLista
          titulo={t("perfil.tema")}
          derecha={
            <SelectorSegmentado
              etiqueta={t("perfil.tema")}
              opciones={[
                { valor: "oscuro", etiqueta: t("perfil.temaOscuro") },
                { valor: "claro", etiqueta: t("perfil.temaClaro") },
              ]}
              seleccionado={preferencias.tema}
              onCambio={(tema) => cambiar({ tema })}
            />
          }
        />
        <FilaLista
          apilado
          titulo={t("perfil.tamanoTexto")}
          derecha={
            <SelectorSegmentado
              etiqueta={t("perfil.tamanoTexto")}
              opciones={ESCALAS}
              seleccionado={preferencias.escala}
              onCambio={(escala) => cambiar({ escala })}
            />
          }
        />
      </Lista>

      <Lista>
        <FilaLista primera titulo={t("perfil.privacidad")} onPress={() => {}} />
        <FilaLista titulo={t("perfil.cerrarSesion")} tono="peligro" onPress={() => void cerrarSesion()} testID="cerrar-sesion" />
      </Lista>
    </Pantalla>
  );
}
