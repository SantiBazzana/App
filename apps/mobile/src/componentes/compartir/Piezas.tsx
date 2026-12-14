import { estadoDeEnlace, SECCIONES_ENLACE, type EstadoEnlace } from "@app/shared";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import type { Enlace } from "@/lib/enlaces";
import { diaMes, hoyIso } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

function resumenDeAperturas(e: Enlace): string {
  if (e.accesos === 0) return t("compartir.sinAperturas");
  return t(e.accesos === 1 ? "compartir.unaApertura" : "compartir.aperturas", { n: e.accesos });
}

function detalle(e: Enlace, estado: EstadoEnlace): string {
  if (estado === "revocado") return t("compartir.cortado", { fecha: diaMes(e.revocadoEn ?? e.venceEn) });
  if (estado === "vencido") return `${t("compartir.vencio", { fecha: diaMes(e.venceEn) })} · ${resumenDeAperturas(e)}`;
  const partes = [t("compartir.vence", { fecha: diaMes(e.venceEn) }), resumenDeAperturas(e)];
  if (e.ultimoAccesoEn) {
    const d = new Date(e.ultimoAccesoEn);
    const cuando =
      hoyIso(d) === hoyIso()
        ? t("compartir.ultimaHoy", { hora: `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}` })
        : t("compartir.ultima", { fecha: diaMes(e.ultimoAccesoEn) });
    return `${partes.join(" · ")}, ${cuando}`;
  }
  return partes.join(" · ");
}

function contenido(e: Enlace): string {
  // La base las devuelve en orden alfabético: acá van en el orden del formulario.
  const texto = SECCIONES_ENLACE.filter((s) => e.secciones.includes(s)).map((s) => t(`compartir.corto.${s}`)).join(", ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Tarjeta de un enlace (mockup 6): rango, estado, qué muestra, vencimiento y aperturas. */
export function TarjetaEnlace({ enlace, onRevocar }: { enlace: Enlace; onRevocar: () => void }) {
  const { tokens } = useApariencia();
  const estado = estadoDeEnlace(enlace, new Date());
  const fondo = { vigente: tokens.colorSuccessSoft, vencido: tokens.colorWarningSoft, revocado: tokens.colorDangerSoft }[estado];
  return (
    <View
      testID={`enlace-${enlace.id}`}
      style={{
        gap: tokens.space2,
        padding: tokens.space4,
        borderRadius: tokens.radiusLg,
        borderWidth: 1,
        borderColor: tokens.colorBorder,
        backgroundColor: tokens.colorSurface,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: tokens.space3 }}>
        <Texto peso="bold">{`${diaMes(enlace.desde)} – ${diaMes(enlace.hasta)}`}</Texto>
        <View style={{ paddingHorizontal: tokens.space3, paddingVertical: tokens.space1, borderRadius: tokens.radiusFull, backgroundColor: fondo }}>
          <Texto tamanio="xs" peso="semibold">{t(`compartir.estado.${estado}`)}</Texto>
        </View>
      </View>
      <Texto tamanio="sm" tono="muted">{contenido(enlace)}</Texto>
      <Texto tamanio="xs" tono="muted">{detalle(enlace, estado)}</Texto>
      {estado === "vigente" ? <Boton etiqueta={t("compartir.revocar")} variante="peligro" onPress={onRevocar} /> : null}
    </View>
  );
}

/** Confirmación antes de cortar un enlace (mockup 7). */
export function HojaRevocar({
  visible,
  cargando,
  onConfirmar,
  onCancelar,
}: {
  visible: boolean;
  cargando: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const { tokens } = useApariencia();
  const inferior = useSafeAreaInsets().bottom;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancelar}>
      <Pressable
        accessibilityLabel={t("compartir.cancelar")}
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
          <View style={{ width: 40, height: 5, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorBorderStrong, alignSelf: "center" }} />
          <Texto tamanio="lg" peso="bold" accessibilityRole="header">{t("compartir.revocarTitulo")}</Texto>
          <Texto tamanio="sm" tono="muted">{t("compartir.revocarTexto")}</Texto>
          <Boton etiqueta={t("compartir.revocarConfirmar")} variante="peligro" grande cargando={cargando} onPress={onConfirmar} />
          <Boton etiqueta={t("compartir.cancelar")} variante="secundario" onPress={onCancelar} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Fila con casilla (mockup 4): toda la fila es el área táctil. */
export function Casilla({
  etiqueta,
  marcada,
  deshabilitada,
  primera,
  onCambio,
}: {
  etiqueta: string;
  marcada: boolean;
  deshabilitada?: boolean;
  primera?: boolean;
  onCambio: (v: boolean) => void;
}) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={etiqueta}
      accessibilityState={{ checked: marcada, disabled: !!deshabilitada }}
      disabled={deshabilitada}
      onPress={() => onCambio(!marcada)}
      style={{
        minHeight: tokens.touchPrimary,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.space3,
        paddingHorizontal: tokens.space4,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: tokens.colorBorder,
        opacity: deshabilitada ? 0.45 : 1,
      }}
    >
      <Texto style={{ flexShrink: 1 }}>{etiqueta}</Texto>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: tokens.radiusSm,
          borderWidth: 2,
          borderColor: marcada ? tokens.brandAccent : tokens.colorBorderStrong,
          backgroundColor: marcada ? tokens.brandAccent : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {marcada ? <Texto tamanio="sm" peso="bold" tono="sobreAcento">✓</Texto> : null}
      </View>
    </Pressable>
  );
}
