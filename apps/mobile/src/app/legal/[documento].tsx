import { CONSENTIMIENTOS_OPCIONALES, DOCUMENTOS_LEGALES, etiquetas } from "@app/shared";
import { useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

function MarcaProvisorio() {
  const { tokens } = useApariencia();
  return (
    <View style={{ alignSelf: "flex-start", paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusFull, backgroundColor: tokens.colorWarningSoft }}>
      <Texto tamanio="xs" peso="bold" mayusculas style={{ color: tokens.colorWarning }}>{t("legal.provisorio")}</Texto>
    </View>
  );
}

const fechaDeDocumento = (iso: string) => {
  const [a, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}/${a}`;
};

/**
 * Texto completo (C-06, mockup 3): términos, privacidad o el detalle de un consentimiento,
 * desde `@app/shared` (el mismo texto que la web).
 */
export default function DocumentoLegal() {
  const { tokens } = useApariencia();
  const { documento } = useLocalSearchParams<{ documento: string }>();
  const doc = documento === "terminos" || documento === "privacidad" ? DOCUMENTOS_LEGALES[documento] : null;
  const consentimiento = CONSENTIMIENTOS_OPCIONALES.find((c) => c.tipo === documento);

  return (
    <PantallaAcceso volver={t("legal.volver")}>
      {doc ? (
        <>
          {doc.provisorio ? <MarcaProvisorio /> : null}
          <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{doc.titulo}</Texto>
          <Texto tamanio="xs" tono="subtle">{t("legal.version", { version: doc.version, fecha: fechaDeDocumento(doc.actualizado) })}</Texto>
          {doc.secciones.map((s) => (
            <View key={s.titulo} style={{ gap: tokens.space2 }}>
              <Texto peso="bold" accessibilityRole="header">{s.titulo}</Texto>
              {s.parrafos.map((p) => <Texto key={p} tamanio="sm" tono="muted">{p}</Texto>)}
            </View>
          ))}
        </>
      ) : consentimiento ? (
        <>
          <MarcaProvisorio />
          <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{etiquetas.tipoConsentimiento[consentimiento.tipo]}</Texto>
          <Texto tamanio="xs" tono="subtle">{consentimiento.version}</Texto>
          <Texto>{consentimiento.resumen}</Texto>
          {consentimiento.detalle.map((p) => <Texto key={p} tamanio="sm" tono="muted">{p}</Texto>)}
        </>
      ) : null}
    </PantallaAcceso>
  );
}
