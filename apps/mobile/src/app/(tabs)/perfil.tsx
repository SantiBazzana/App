import { etiquetas, estadoDeEnlace } from "@app/shared";
import { router } from "expo-router";
import { View } from "react-native";
import { Chip, EtiquetaSeccion, FilaLista, Lista, SelectorSegmentado } from "@/componentes/Basicos";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useEnlaces } from "@/estado/enlaces";
import { useNoLeidos } from "@/estado/comentarios";
import { useSinLeer } from "@/estado/notificaciones";
import { useDesafios, useLogros } from "@/estado/desafios";
import { logrosSinVer } from "@/lib/desafios";
import { puedeInvitar, sedesParaInvitar } from "@/lib/invitaciones";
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

/** Un código para la única sede, o primero la hoja para elegir la sede (mockup 6 y 7). */
async function generarCodigo(gimnasioId: string, usuarioId: string, roles: readonly string[]) {
  const sedes = await sedesParaInvitar(gimnasioId, usuarioId, roles);
  const [unica] = sedes;
  if (sedes.length === 1 && unica) router.push({ pathname: "/codigo-mostrador", params: { sede: unica.id, nombreSede: unica.nombre } });
  else if (sedes.length > 1) router.push({ pathname: "/elegir-sede", params: { sedes: JSON.stringify(sedes) } });
}

function iniciales(nombre: string | null, apellido: string | null): string {
  return `${nombre?.[0] ?? ""}${apellido?.[0] ?? ""}`.toUpperCase() || "·";
}

export default function Perfil() {
  const { tokens } = useApariencia();
  const { sesion, cerrarSesion } = useSesion();
  const { preferencias, perfil, cambiar } = usePreferencias();
  const { cadena, servicio } = useCadenaDeLaApp();
  // Cadena suspendida: solo lectura (spec app-de-la-cadena, "Servicio suspendido").
  const soloLectura = servicio === "suspendido";
  const { resultado: enlaces } = useEnlaces(cadena?.id ?? null);
  const compartidos = enlaces?.ok ? enlaces.enlaces.filter((e) => estadoDeEnlace(e, new Date()) === "vigente").length : 0;
  const noLeidos = useNoLeidos();
  const notificacionesSinLeer = useSinLeer();
  const desafios = useDesafios().datos;
  const logros = useLogros().datos;
  const enCurso = desafios?.desafios.filter((d) => d.estado === "en_curso").length;
  const logrosNuevos = logrosSinVer(logros ?? []).length;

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
        {cadena ? (
          <>
            <FilaLista
              primera
              titulo={cadena.nombre}
              subtitulo={cadena.roles.map((r) => etiquetas.rol[r]).join(" · ")}
              testID="fila-cadena"
            />
            <FilaLista
              apilado
              titulo={t("perfil.misSedes")}
              derecha={
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }} testID="sedes">
                  {cadena.sedes.length > 0
                    ? cadena.sedes.map((s) => <Chip key={s.id} texto={s.nombre} acento />)
                    : <Chip texto={t("perfil.sinSedes")} />}
                </View>
              }
            />
          </>
        ) : (
          <FilaLista primera titulo={t("perfil.sinGimnasio")} />
        )}
      </Lista>

      {cadena && sesion && puedeInvitar(cadena.roles) ? (
        <>
          <EtiquetaSeccion>{t("mostrador.seccion")}</EtiquetaSeccion>
          <Lista>
            <FilaLista
              primera
              titulo={t("mostrador.generar")}
              subtitulo={t("mostrador.generarAyuda")}
              testID="generar-codigo"
              onPress={() => void generarCodigo(cadena.id, sesion.user.id, cadena.roles)}
            />
          </Lista>
        </>
      ) : null}

      {cadena ? (
        <>
          <EtiquetaSeccion>{t("desafios.perfilSeccion")}</EtiquetaSeccion>
          <Lista>
            <FilaLista
              primera
              titulo={t("desafios.titulo")}
              subtitulo={enCurso === undefined ? undefined : enCurso > 0 ? t("desafios.perfilEnCurso", { n: enCurso }) : t("desafios.perfilSinEnCurso")}
              onPress={() => router.push("/desafios")}
              testID="ir-desafios"
            />
            <FilaLista
              titulo={t("logros.perfilFila")}
              subtitulo={logros ? t("logros.perfilResumen", { n: logros.filter((l) => l.obtenidoEn).length, total: logros.length }) : undefined}
              derecha={
                logrosNuevos > 0 ? (
                  <View
                    accessible
                    accessibilityLabel={logrosNuevos === 1 ? t("logros.perfilNuevo") : t("logros.perfilNuevos", { n: logrosNuevos })}
                    style={{
                      minWidth: 24,
                      paddingHorizontal: tokens.space2,
                      paddingVertical: 2,
                      borderRadius: tokens.radiusFull,
                      backgroundColor: tokens.brandAccent,
                      alignItems: "center",
                    }}
                    testID="logros-nuevos"
                  >
                    <Texto tamanio="xs" peso="bold" tono="sobreAcento">{String(logrosNuevos)}</Texto>
                  </View>
                ) : undefined
              }
              onPress={() => router.push("/logros")}
              testID="ir-logros"
            />
          </Lista>
          <Lista>
            <FilaLista primera titulo={t("social.titulo")} subtitulo={t("social.perfilSubtitulo")} onPress={() => router.push("/social")} testID="ir-social" />
          </Lista>
          <EtiquetaSeccion>{t("comentarios.perfilSeccion")}</EtiquetaSeccion>
          <Lista>
            <FilaLista
              primera
              titulo={t("comentarios.perfilFila")}
              subtitulo={t("comentarios.perfilSubtitulo")}
              derecha={
                noLeidos && noLeidos.cantidad > 0 ? (
                  <View
                    accessible
                    accessibilityLabel={t("comentarios.perfilNoLeidos", { n: noLeidos.cantidad })}
                    style={{
                      minWidth: 24,
                      paddingHorizontal: tokens.space2,
                      paddingVertical: 2,
                      borderRadius: tokens.radiusFull,
                      backgroundColor: tokens.brandAccent,
                      alignItems: "center",
                    }}
                    testID="comentarios-no-leidos"
                  >
                    <Texto tamanio="xs" peso="bold" tono="sobreAcento">{String(noLeidos.cantidad)}</Texto>
                  </View>
                ) : undefined
              }
              onPress={() => router.push("/comentarios")}
              testID="ir-comentarios"
            />
          </Lista>
        </>
      ) : null}

      <EtiquetaSeccion>{t("notificaciones.perfilSeccion")}</EtiquetaSeccion>
      <Lista>
        <FilaLista
          primera
          titulo={t("notificaciones.perfilFila")}
          subtitulo={t("notificaciones.perfilSubtitulo")}
          derecha={
            notificacionesSinLeer > 0 ? (
              <View
                accessible
                accessibilityLabel={t("notificaciones.perfilNoLeidas", { n: notificacionesSinLeer })}
                style={{ minWidth: 24, paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccent, alignItems: "center" }}
                testID="notificaciones-sin-leer"
              >
                <Texto tamanio="xs" peso="bold" tono="sobreAcento">{String(notificacionesSinLeer)}</Texto>
              </View>
            ) : undefined
          }
          onPress={() => router.push("/notificaciones")}
          testID="ir-notificaciones"
        />
        <FilaLista titulo={t("notificaciones.perfilResumen")} onPress={() => router.push("/resumen-semanal")} testID="ir-resumen-semanal" />
        <FilaLista titulo={t("notificaciones.perfilPreferencias")} onPress={() => router.push("/notificaciones-preferencias")} testID="ir-preferencias-notificaciones" />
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
              deshabilitado={soloLectura}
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
              deshabilitado={soloLectura}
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
              deshabilitado={soloLectura}
              onCambio={(escala) => cambiar({ escala })}
            />
          }
        />
      </Lista>

      <Lista>
        <FilaLista
          primera
          titulo={t("exportarHistorial.fila")}
          subtitulo={t("exportarHistorial.filaSubtitulo")}
          onPress={() => router.push("/exportar-historial")}
          testID="ir-exportar-historial"
        />
        <FilaLista titulo={t("perfil.privacidad")} onPress={() => router.push("/privacidad")} testID="ir-privacidad" />
        <FilaLista
          titulo={t("compartir.fila")}
          subtitulo={
            compartidos > 0 ? (compartidos === 1 ? t("compartir.unVigente") : t("compartir.vigentes", { n: compartidos })) : undefined
          }
          onPress={() => router.push("/compartir")}
          testID="ir-compartir"
        />
        <FilaLista titulo={t("profesionales.fila")} onPress={() => router.push("/profesionales")} testID="ir-profesionales" />
        <FilaLista titulo={t("perfil.cerrarSesion")} tono="peligro" onPress={() => void cerrarSesion()} testID="cerrar-sesion" />
      </Lista>
    </Pantalla>
  );
}
