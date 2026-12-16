import type { MisProfesionales } from "@app/shared";
import { SECCIONES_PROFESIONAL } from "@app/shared";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { diaMes } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

type Acceso = MisProfesionales["accesos"][number];
type Invitacion = MisProfesionales["invitaciones"][number];

const resumenDe = (secciones: readonly string[]) =>
  SECCIONES_PROFESIONAL.filter((s) => secciones.includes(s))
    .map((s) => t(`profesionales.seccion.${s}`).toLowerCase())
    .join(", ");

function Etiqueta({ texto, fondo }: { texto: string; fondo: string }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        paddingHorizontal: tokens.space3,
        paddingVertical: tokens.space1,
        borderRadius: tokens.radiusFull,
        backgroundColor: fondo,
      }}
    >
      <Texto tamanio="xs" peso="semibold">
        {texto}
      </Texto>
    </View>
  );
}

function Tarjeta({ testID, children }: { testID: string; children: React.ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View
      testID={testID}
      style={{
        gap: tokens.space2,
        padding: tokens.space4,
        borderRadius: tokens.radiusLg,
        borderWidth: 1,
        borderColor: tokens.colorBorder,
        backgroundColor: tokens.colorSurface,
      }}
    >
      {children}
    </View>
  );
}

/** Invitación pendiente (mockups 1 y 5): enviada o sin enviar, con reenviar y cancelar. */
export function TarjetaInvitacion({
  invitacion,
  onReenviar,
  onCancelar,
}: {
  invitacion: Invitacion;
  onReenviar: () => void;
  onCancelar: () => void;
}) {
  const { tokens } = useApariencia();
  const fecha = diaMes(invitacion.venceEn.slice(0, 10));
  const detalle = invitacion.vencida
    ? t("profesionales.vencida")
    : t(invitacion.enviadaEn ? "profesionales.pendiente" : "profesionales.sinEnviar", { fecha });
  return (
    <Tarjeta testID={`invitacion-${invitacion.id}`}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          gap: tokens.space3,
        }}
      >
        <Texto peso="bold">{invitacion.email}</Texto>
        <Etiqueta
          texto={detalle}
          fondo={
            invitacion.enviadaEn && !invitacion.vencida
              ? tokens.colorSuccessSoft
              : tokens.colorWarningSoft
          }
        />
      </View>
      <Texto tamanio="sm" tono="muted">
        {resumenDe(invitacion.secciones)}
      </Texto>
      <View style={{ flexDirection: "row", gap: tokens.space3 }}>
        <Boton etiqueta={t("profesionales.reenviar")} variante="secundario" onPress={onReenviar} />
        <Boton etiqueta={t("profesionales.cancelar")} variante="fantasma" onPress={onCancelar} />
      </View>
    </Tarjeta>
  );
}

const aperturas = (n: number) =>
  n === 0
    ? t("profesionales.sinAperturas")
    : t(n === 1 ? "profesionales.unaApertura" : "profesionales.aperturas", { n });

/** Profesional con acceso (mockup 1): toda la tarjeta abre el detalle. */
export function TarjetaAcceso({ acceso, onAbrir }: { acceso: Acceso; onAbrir: () => void }) {
  const { tokens } = useApariencia();
  const fondo = {
    vigente: tokens.colorSuccessSoft,
    vencido: tokens.colorWarningSoft,
    revocado: tokens.colorDangerSoft,
  }[acceso.estado];
  const hasta = t("profesionales.hasta", { fecha: diaMes(acceso.venceEn.slice(0, 10)) });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={acceso.email ?? t("profesionales.detalleTitulo")}
      onPress={onAbrir}
    >
      <Tarjeta testID={`acceso-${acceso.id}`}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: tokens.space3,
          }}
        >
          <Texto peso="bold">{acceso.email ?? t("profesionales.detalleTitulo")}</Texto>
          <Etiqueta
            texto={t(`profesionales.${acceso.estado === "revocado" ? "cortado" : acceso.estado}`)}
            fondo={fondo}
          />
        </View>
        <Texto tamanio="sm" tono="muted">
          {resumenDe(acceso.secciones)}
        </Texto>
        <Texto tamanio="xs" tono="muted">
          {[
            hasta,
            acceso.puedeEditarMetas ? t("profesionales.puedeEditarCorto") : t("profesionales.solo"),
            aperturas(acceso.aperturas),
          ].join(" · ")}
        </Texto>
      </Tarjeta>
    </Pressable>
  );
}

/** Confirmación antes de cortar un acceso o cancelar (mockup 4). */
export function HojaConfirmar({
  visible,
  titulo,
  texto,
  confirmar,
  cargando,
  onConfirmar,
  onCancelar,
  variante = "peligro",
}: {
  variante?: "peligro" | "primario";
  visible: boolean;
  titulo: string;
  texto: string;
  confirmar: string;
  cargando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const { tokens } = useApariencia();
  const inferior = useSafeAreaInsets().bottom;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancelar}>
      <Pressable
        accessibilityLabel={t("profesionales.cancelarHoja")}
        onPress={onCancelar}
        style={{ flex: 1, backgroundColor: tokens.colorOverlay, justifyContent: "flex-end" }}
      >
        <Pressable
          accessibilityViewIsModal
          onPress={() => {}}
          style={{
            backgroundColor: tokens.colorSurface,
            borderTopLeftRadius: tokens.radiusXl,
            borderTopRightRadius: tokens.radiusXl,
            padding: tokens.space4,
            paddingBottom: tokens.space6 + inferior,
            gap: tokens.space3,
          }}
        >
          <View
            style={{
              width: 40,
              height: 5,
              borderRadius: tokens.radiusFull,
              backgroundColor: tokens.colorBorderStrong,
              alignSelf: "center",
            }}
          />
          <Texto tamanio="lg" peso="bold" accessibilityRole="header">
            {titulo}
          </Texto>
          <Texto tamanio="sm" tono="muted">
            {texto}
          </Texto>
          <Boton
            etiqueta={confirmar}
            variante={variante}
            grande
            cargando={cargando}
            onPress={onConfirmar}
          />
          <Boton
            etiqueta={t("profesionales.cancelarHoja")}
            variante="secundario"
            onPress={onCancelar}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
