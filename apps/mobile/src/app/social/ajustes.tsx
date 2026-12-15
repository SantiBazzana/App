import { aliasSocialSchema } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView } from "react-native";
import { Aviso, CampoTexto, FilaLista, Lista } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, Hoja, PantallaEjercicios, PieDePantalla } from "@/componentes/Ejercicios";
import { EstadoLectura } from "@/componentes/social/Piezas";
import { Texto } from "@/componentes/Texto";
import { useConsentimientos } from "@/estado/consentimientos";
import { useAccionSocial, useMiPerfilSocial } from "@/estado/social";
import { t } from "@/i18n/t";
import { cambiarAlias, textoDeErrorSocial } from "@/lib/social";
import { useApariencia } from "@/tema/apariencia";

/** Ajustes de Social (C-46, mockups 13 y 15): alias, bloqueados y desactivar. */
export default function AjustesSocial() {
  const { tokens } = useApariencia();
  const { retirar } = useConsentimientos();
  const perfil = useMiPerfilSocial();
  const [alias, setAlias] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const guardar = useAccionSocial((g, valor: string) => cambiarAlias(g, valor), () => setAlias(null));
  const desactivar = useAccionSocial(
    async () => {
      const r = await retirar("perfil_social");
      if (!r.ok) throw new Error(r.mensaje);
    },
    () => {
      setConfirmando(false);
      router.dismissTo("/social");
    },
  );
  const yo = perfil.data;
  const valor = alias ?? yo?.alias ?? "";
  const valido = aliasSocialSchema.safeParse(valor);

  return (
    <PantallaEjercicios testID="pantalla-ajustes-social">
      <BarraNavegacion titulo={t("social.ajustes")} respaldo="/social" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }} keyboardShouldPersistTaps="handled">
        {!yo ? <EstadoLectura consulta={perfil} /> : null}
        {yo ? (
          <>
            <CampoTexto
              etiqueta={t("social.alias")}
              value={valor}
              onChangeText={setAlias}
              maxLength={20}
              autoCorrect={false}
              ayuda={t("social.aliasAyuda")}
              error={!valido.success ? t("social.errorAliasInvalido") : undefined}
              testID="alias"
            />
            <Texto tamanio="sm" tono="muted">{t("social.aliasAviso")}</Texto>
            {guardar.error ? <Aviso tono="error" texto={textoDeErrorSocial(guardar.error)} testID="error-alias" /> : null}
            <Boton
              etiqueta={t("social.guardarAlias")}
              variante="secundario"
              disabled={!valido.success || valido.data === yo.alias}
              cargando={guardar.isPending}
              onPress={() => valido.success && guardar.mutate(valido.data)}
              testID="guardar-alias"
            />
            <Lista>
              <FilaLista
                primera
                titulo={t("social.bloqueadosN", { n: yo.bloqueados })}
                onPress={() => router.push({ pathname: "/social/lista", params: { lado: "bloqueados" } })}
                testID="ir-bloqueados"
              />
            </Lista>
          </>
        ) : null}
      </ScrollView>
      {yo ? (
        <PieDePantalla>
          <Boton etiqueta={t("social.desactivar")} variante="peligro" onPress={() => setConfirmando(true)} testID="desactivar" />
        </PieDePantalla>
      ) : null}

      <Hoja visible={confirmando} onCerrar={() => setConfirmando(false)} titulo={t("social.desactivarTitulo")}>
        <Texto tono="muted">{t("social.desactivarTexto")}</Texto>
        {desactivar.error ? <Aviso tono="error" texto={t("social.errorAccion")} /> : null}
        <Boton etiqueta={t("social.desactivarConfirmar")} variante="peligro" cargando={desactivar.isPending} onPress={() => desactivar.mutate()} testID="confirmar-desactivar" />
        <Boton etiqueta={t("social.cancelar")} variante="fantasma" onPress={() => setConfirmando(false)} />
      </Hoja>
    </PantallaEjercicios>
  );
}
