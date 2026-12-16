import { CONSENTIMIENTOS_OPCIONALES, etiquetas, type TipoConsentimientoOpcional } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Aviso, EtiquetaSeccion, FilaLista, Lista } from "@/componentes/Basicos";
import { PantallaAcceso } from "@/componentes/Acceso";
import { FilaConsentimiento, HojaRetiro } from "@/componentes/Consentimientos";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { fechaCorta } from "@/lib/fecha";

/**
 * Perfil → Privacidad (C-06, mockup 4 a 6; C-25 suma "Tus datos"): encender es inmediato; apagar pide confirmación.
 * Para un menor sin autorización, el registro nutricional queda deshabilitado.
 */
export default function Privacidad() {
  const { nombre, servicio } = useCadenaDeLaApp();
  const { vigente, otorgar, retirar, nutricionBloqueada, faltaFechaNacimiento } = useConsentimientos();
  const { preferencias, cambiar: cambiarPreferencias } = usePreferencias();
  const comparte = !!vigente("compartir_entrenador");
  const [aRetirar, setARetirar] = useState<TipoConsentimientoOpcional | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Cadena suspendida: no se otorga nada nuevo, pero retirar siempre se puede.
  const suspendida = servicio === "suspendido";

  const cambiar = async (tipo: TipoConsentimientoOpcional, activar: boolean) => {
    if (!activar) {
      setARetirar(tipo);
      return;
    }
    setError(null);
    setOcupado(true);
    const r = await otorgar([tipo]);
    setOcupado(false);
    if (!r.ok) setError(r.mensaje);
  };

  const confirmarRetiro = async () => {
    if (!aRetirar) return;
    setError(null);
    setOcupado(true);
    const r = await retirar(aRetirar);
    setOcupado(false);
    setARetirar(null);
    if (!r.ok) setError(r.mensaje);
  };

  const terminos = vigente("terminos");
  const privacidad = vigente("privacidad");

  return (
    <PantallaAcceso volver={t("privacidad.volverPerfil")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("privacidad.titulo")}</Texto>
      {error ? <Aviso tono="error" texto={error} testID="error-privacidad" /> : null}
      <Lista>
        {CONSENTIMIENTOS_OPCIONALES.filter((c) => c.tipo !== "compartir_nutricionista" || !!vigente(c.tipo)).map((c, i) => {
          const actual = vigente(c.tipo);
          // Las medidas siguen la misma regla de edad que el registro nutricional (C-34, D3).
          const pideEdad = c.tipo === "registro_nutricional" || c.tipo === "medidas_corporales";
          const sinFecha = pideEdad && !actual && faltaFechaNacimiento;
          const bloqueado = sinFecha || (pideEdad && nutricionBloqueada);
          const estado = bloqueado
            ? t(sinFecha ? "legal.necesitaFecha" : "legal.necesitaTutor")
            : actual
              ? t("privacidad.activadoEl", { fecha: fechaCorta(actual.otorgadoEn) }) +
                (c.tipo === "compartir_entrenador" ? t("privacidad.soloEntrenamientos") : "")
              : t("privacidad.desactivado");
          return (
            <FilaConsentimiento
              key={c.tipo}
              primera={i === 0}
              titulo={etiquetas.tipoConsentimiento[c.tipo]}
              texto={estado}
              valor={!!actual}
              deshabilitado={ocupado || bloqueado || (suspendida && !actual)}
              onCambio={(v) => void cambiar(c.tipo, v)}
              onVerMas={bloqueado ? undefined : () => router.push(`/legal/${c.tipo}`)}
              testID={`privacidad-${c.tipo}`}
            />
          );
        })}
      </Lista>
      {nutricionBloqueada ? <Aviso texto={t("privacidad.avisoMenor")} testID="aviso-menor" /> : null}

      {/* C-17 (D4, D5): sin el consentimiento, la preferencia se conserva pero no se aplica. */}
      <EtiquetaSeccion>{t("privacidad.tusEntrenamientos")}</EtiquetaSeccion>
      <Lista>
        <FilaConsentimiento
          primera
          titulo={t("privacidad.visiblesPorDefecto")}
          texto={comparte ? t("privacidad.visiblesPorDefectoTexto") : t("privacidad.visiblesSinConsentimiento")}
          valor={comparte && preferencias.entrenosVisibles}
          deshabilitado={!comparte}
          onCambio={(v) => cambiarPreferencias({ entrenosVisibles: v })}
          testID="privacidad-entrenos-visibles"
        />
      </Lista>

      <EtiquetaSeccion>{t("privacidad.documentos")}</EtiquetaSeccion>
      <Lista>
        <FilaLista
          primera
          titulo={t("legal.terminos")}
          subtitulo={terminos ? t("privacidad.aceptadosEl", { fecha: fechaCorta(terminos.otorgadoEn) }) : undefined}
          onPress={() => router.push("/legal/terminos")}
        />
        <FilaLista
          titulo={t("legal.privacidad")}
          subtitulo={privacidad ? t("privacidad.aceptadaEl", { fecha: fechaCorta(privacidad.otorgadoEn) }) : undefined}
          onPress={() => router.push("/legal/privacidad")}
        />
      </Lista>
      <Texto tamanio="xs" tono="muted">{t("privacidad.soloEnCadena", { gimnasio: nombre })}</Texto>
      {/* RN-PV-06 (C-26): el aviso de salud, siempre a mano después de aceptar. */}
      <Aviso texto={t("legal.avisoSalud")} testID="aviso-salud" />

      {/* C-25: exportar y borrar, solo de esta cadena. */}
      <EtiquetaSeccion>{t("datosTitular.seccion")}</EtiquetaSeccion>
      <Lista>
        <FilaLista
          primera
          titulo={t("datosTitular.exportar")}
          subtitulo={t("datosTitular.exportarSubtitulo")}
          onPress={() => router.push("/exportar-datos")}
          testID="ir-exportar"
        />
        <FilaLista
          titulo={t("datosTitular.borrar")}
          subtitulo={t("datosTitular.borrarSubtitulo", { gimnasio: nombre })}
          tono="peligro"
          onPress={() => router.push("/borrar-cuenta")}
          testID="ir-borrar"
        />
      </Lista>
      <Texto tamanio="xs" tono="muted">{t("datosTitular.soloEstaCadena", { gimnasio: nombre })}</Texto>

      <HojaRetiro tipo={aRetirar} cargando={ocupado} onConfirmar={() => void confirmarRetiro()} onCancelar={() => setARetirar(null)} />
    </PantallaAcceso>
  );
}
