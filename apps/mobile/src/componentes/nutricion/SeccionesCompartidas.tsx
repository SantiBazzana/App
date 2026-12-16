import { seccionesOfrecidas, type SeccionNutricionista } from "@app/shared";
import type { ReactNode } from "react";
import { View } from "react-native";
import { Interruptor, Tarjeta } from "@/componentes/Basicos";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

function Fila({ titulo, ayuda, children }: { titulo: string; ayuda: string; children: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchMin }}>
      <View style={{ flex: 1 }}>
        <Texto tamanio="sm" peso="semibold">{titulo}</Texto>
        <Texto tamanio="xs" tono="muted">{ayuda}</Texto>
      </View>
      {children}
    </View>
  );
}

/** C-55b (mockups B7 a B9): lo opcional que el socio le comparte a su nutricionista, una cosa por vez. */
export function SeccionesCompartidas(props: {
  elegidas: readonly SeccionNutricionista[];
  esMenor: boolean;
  conMedidas: boolean;
  onCambio: (secciones: SeccionNutricionista[]) => void;
  conBase?: boolean;
  deshabilitado?: boolean;
}) {
  const { tokens } = useApariencia();
  return (
    <>
      <Tarjeta style={{ gap: tokens.space4 }}>
        {props.conBase ? (
          <Fila titulo={t("nutricionista.base")} ayuda={t("nutricionista.baseAyuda")}>
            <Texto tamanio="xs" peso="semibold" tono="muted">{t("nutricionista.siempre")}</Texto>
          </Fila>
        ) : null}
        {seccionesOfrecidas(props).map(({ seccion, habilitada }) => {
          const prendida = props.elegidas.includes(seccion);
          return (
            <Fila
              key={seccion}
              titulo={t(`nutricionista.secciones.${seccion}`)}
              ayuda={habilitada ? t(`nutricionista.ayudas.${seccion}`) : t("nutricionista.sinMedidas")}
            >
              <Interruptor
                etiqueta={t(`nutricionista.secciones.${seccion}`)}
                testID={`compartir-${seccion}`}
                valor={prendida}
                // Apagar siempre se puede; prender lo del cuerpo pide su consentimiento.
                deshabilitado={props.deshabilitado || (!habilitada && !prendida)}
                onCambio={(v) => props.onCambio(v ? [...props.elegidas, seccion] : props.elegidas.filter((s) => s !== seccion))}
              />
            </Fila>
          );
        })}
      </Tarjeta>
      {props.esMenor ? <Texto tamanio="xs" tono="muted">{t("nutricionista.menorSinFotos")}</Texto> : null}
    </>
  );
}
