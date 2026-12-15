import { router, useLocalSearchParams } from "expo-router";
import { Pressable, ScrollView } from "react-native";
import { Aviso, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EstadoLectura, FilaPerfil } from "@/componentes/social/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAccionSocial, useListaSocial } from "@/estado/social";
import { t } from "@/i18n/t";
import { accionSobrePerfil, textoDeErrorSocial, type AccionSobrePerfil, type Lado } from "@/lib/social";
import { useApariencia } from "@/tema/apariencia";

const LADOS = {
  seguidores: { titulo: "social.seguidoresTitulo", vacio: "social.sinSeguidores", boton: "social.quitar", accion: "quitar_seguidor_social" },
  seguidos: { titulo: "social.siguiendoTitulo", vacio: "social.sinSeguidos", boton: "social.dejarDeSeguir", accion: "dejar_de_seguir_social" },
  bloqueados: { titulo: "social.bloqueadosTitulo", vacio: "social.sinBloqueados", boton: "social.desbloquear", accion: "desbloquear_social" },
} as const satisfies Record<Lado, { titulo: string; vacio: string; boton: string; accion: AccionSobrePerfil }>;

const esLado = (v: unknown): v is Lado => typeof v === "string" && v in LADOS;

/** Seguidores, siguiendo y bloqueados (C-46, mockups 11, 12 y 14). */
export default function ListaDeSocios() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ lado?: string }>();
  const lado: Lado = esLado(params.lado) ? params.lado : "seguidores";
  const conf = LADOS[lado];
  const lista = useListaSocial(lado);
  const accion = useAccionSocial((g, id: string) => accionSobrePerfil(g, conf.accion, id));

  return (
    <PantallaEjercicios testID={`pantalla-${lado}`}>
      <BarraNavegacion titulo={t(conf.titulo)} respaldo="/social" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        {!lista.data ? <EstadoLectura consulta={lista} /> : null}
        {accion.error ? <Aviso tono="error" texto={textoDeErrorSocial(accion.error)} /> : null}
        {lista.data?.length === 0 ? <Texto tono="muted">{t(conf.vacio)}</Texto> : null}
        {lista.data && lista.data.length > 0 ? (
          <Tarjeta style={{ gap: tokens.space2 }}>
            {lista.data.map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                disabled={lado === "bloqueados"}
                onPress={() => router.push({ pathname: "/social/perfil/[id]", params: { id: p.id } })}
              >
                <FilaPerfil alias={p.alias} derecha={<Boton etiqueta={t(conf.boton)} variante="secundario" onPress={() => accion.mutate(p.id)} testID={`accion-${p.alias}`} />} />
              </Pressable>
            ))}
          </Tarjeta>
        ) : null}
        {lado === "bloqueados" ? <Texto tamanio="sm" tono="muted">{t("social.desbloquearNota")}</Texto> : null}
      </ScrollView>
    </PantallaEjercicios>
  );
}
