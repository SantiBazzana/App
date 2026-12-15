import type { TipoPublicacion } from "@app/shared";
import { router } from "expo-router";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Hoja } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { usePreferencias } from "@/estado/preferencias";
import { useAccionSocial, useMiPerfilSocial, useVistaPrevia } from "@/estado/social";
import { t } from "@/i18n/t";
import { borrarPublicacion, publicar, textoDeErrorSocial } from "@/lib/social";
import { EstadoLectura, TarjetaPublicacion } from "./Piezas";

/**
 * «Compartir» (C-46, mockups 16 y 17): muestra la publicación tal como la van a ver los seguidores y
 * publica solo si el socio confirma. Sin Social activo, ofrece activarlo.
 */
export function HojaCompartir({ tipo, referencia, onCerrar }: { tipo: TipoPublicacion; referencia: string | null; onCerrar: () => void }) {
  const perfil = useMiPerfilSocial(!!referencia);
  return (
    <Hoja visible={!!referencia} onCerrar={onCerrar} titulo={t(perfil.data === null ? "social.compartirSinPerfilTitulo" : "social.previaTitulo")} testID="hoja-compartir">
      {perfil.data ? (
        <Previa tipo={tipo} referencia={referencia} alias={perfil.data.alias} onCerrar={onCerrar} />
      ) : perfil.data === null ? (
        <>
          <Texto tono="muted">{t("social.compartirSinPerfilTexto")}</Texto>
          <Boton
            etiqueta={t("social.activarSocial")}
            onPress={() => {
              onCerrar();
              router.push("/social");
            }}
            testID="ir-a-activar"
          />
        </>
      ) : (
        <EstadoLectura consulta={perfil} />
      )}
      <Boton etiqueta={t("social.cancelar")} variante="fantasma" onPress={onCerrar} testID="cerrar-compartir" />
    </Hoja>
  );
}

function Previa({ tipo, referencia, alias, onCerrar }: { tipo: TipoPublicacion; referencia: string | null; alias: string; onCerrar: () => void }) {
  const { preferencias } = usePreferencias();
  const previa = useVistaPrevia(tipo, referencia);
  const compartir = useAccionSocial((g) => publicar(g, tipo, referencia!), onCerrar);
  const borrar = useAccionSocial((_g, id: string) => borrarPublicacion(id), onCerrar);
  const error = compartir.error ?? borrar.error;
  if (!previa.data) return <EstadoLectura consulta={previa} />;
  const publicada = previa.data.publicacionId;
  return (
    <>
      <TarjetaPublicacion alias={alias} unidad={preferencias.unidadPeso} contenido={previa.data} testID="vista-previa" />
      <Texto tamanio="sm" tono="muted">{t(publicada ? "social.yaCompartido" : "social.previaTexto")}</Texto>
      {error ? <Aviso tono="error" texto={textoDeErrorSocial(error)} /> : null}
      {publicada ? (
        <Boton etiqueta={t("social.borrarPublicacion")} variante="secundario" cargando={borrar.isPending} onPress={() => borrar.mutate(publicada)} testID="borrar-publicacion" />
      ) : (
        <Boton etiqueta={t("social.publicar")} cargando={compartir.isPending} onPress={() => compartir.mutate()} testID="publicar" />
      )}
    </>
  );
}
