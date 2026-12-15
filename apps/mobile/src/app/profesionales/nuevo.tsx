import {
  DIAS_DE_ACCESO,
  pedidoInvitacionSchema,
  resumenDeAcceso,
  SECCIONES_PROFESIONAL,
  type SeccionProfesional,
} from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import {
  Aviso,
  CampoTexto,
  EtiquetaSeccion,
  Lista,
  SelectorSegmentado,
  Tarjeta,
} from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Casilla } from "@/componentes/compartir/Piezas";
import { PedirFecha } from "@/componentes/nutricion/PedirFecha";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { t } from "@/i18n/t";
import { calcularEdad, MAYORIA_DE_EDAD } from "@app/shared";
import { enmascararFecha, fechaTipeadaAIso, hoyIso, sumarDias } from "@/lib/fecha";
import { invitarProfesional, type InvitacionEnviada } from "@/lib/profesionales";

const tipeada = (iso: string) => iso.split("-").reverse().join("/");

/** C-33 (mockups 2, 3, 5 y 8): qué ve, por cuánto tiempo y si puede editar metas; antes de enviar se revisa. */
export default function NuevaInvitacion() {
  const { cadena, servicio } = useCadenaDeLaApp();
  const { nutricionBloqueada, faltaFechaNacimiento, legal, vigente, edad } = useConsentimientos();
  const [email, setEmail] = useState("");
  const [desde, setDesde] = useState(() => tipeada(sumarDias(hoyIso(), -28)));
  const [elegidas, setElegidas] = useState<SeccionProfesional[]>(["comidas", "fotos", "peso"]);
  const [dias, setDias] = useState<(typeof DIAS_DE_ACCESO)[number]>(DIAS_DE_ACCESO[1]);
  const [editar, setEditar] = useState(false);
  const [paso, setPaso] = useState<"formulario" | "revisar">("formulario");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviada, setEnviada] = useState<InvitacionEnviada | null>(null);

  const esMenor =
    !!edad?.fechaNacimiento && calcularEdad(edad.fechaNacimiento, hoyIso()) < MAYORIA_DE_EDAD;
  const conMedidas = !!vigente("medidas_corporales");
  const conComidas = !!vigente("registro_nutricional");
  // Las fotos de platos necesitan las comidas; medidas y fotos de progreso, su permiso; un menor no comparte fotos de progreso.
  const disponible = (s: SeccionProfesional) =>
    s === "fotos_progreso"
      ? conMedidas && !esMenor
      : s === "medidas"
        ? conMedidas
        : s === "comidas" || s === "fotos"
          ? conComidas
          : true;
  const secciones = SECCIONES_PROFESIONAL.filter(
    (s) => elegidas.includes(s) && disponible(s) && (s !== "fotos" || elegidas.includes("comidas")),
  );

  const pedido = () =>
    pedidoInvitacionSchema(hoyIso(), esMenor).safeParse({
      email,
      secciones,
      historialDesde: fechaTipeadaAIso(desde) ?? "",
      puedeEditarMetas: editar,
      dias,
    });

  const revisar = () => {
    setError(null);
    const r = pedido();
    if (r.success) return setPaso("revisar");
    const campo = r.error.issues[0]?.path[0];
    setError(
      t(
        campo === "email"
          ? "profesionales.errores.EMAIL_INVALIDO"
          : campo === "historialDesde"
            ? "profesionales.errores.HISTORIAL_INVALIDO"
            : "profesionales.errores.SECCIONES_INVALIDAS",
      ),
    );
  };

  const enviar = async () => {
    const r = pedido();
    if (!r.success || !cadena) return;
    setError(null);
    setEnviando(true);
    const res = await invitarProfesional(cadena.id, r.data);
    setEnviando(false);
    if (res.ok) setEnviada(res.valor);
    else {
      setPaso("formulario");
      setError(res.mensaje);
    }
  };

  if (enviada) {
    return (
      <PantallaAcceso volver={t("profesionales.titulo")}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">
          {t(enviada.enviada ? "profesionales.enviadaTitulo" : "profesionales.sinEnviarTitulo")}
        </Texto>
        <Aviso
          tono={enviada.enviada ? "info" : "advertencia"}
          texto={
            enviada.enviada
              ? t("profesionales.enviadaTexto", { email: enviada.email })
              : t("profesionales.sinEnviarTexto")
          }
        />
        <View style={{ flex: 1 }} />
        <Boton etiqueta={t("profesionales.listo")} grande onPress={() => router.back()} />
      </PantallaAcceso>
    );
  }

  const resumen = resumenDeAcceso({
    secciones,
    puedeEditarMetas: editar,
    historialDesde: fechaTipeadaAIso(desde) ?? hoyIso(),
  });

  if (paso === "revisar") {
    return (
      <PantallaAcceso volver={t("profesionales.nuevoTitulo")}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">
          {t("profesionales.revisarTitulo", { email: email.trim().toLowerCase() })}
        </Texto>
        <Tarjeta>
          <Texto>
            <Texto peso="bold">{t("profesionales.verA")}</Texto>{" "}
            {`${resumen.ve}, desde el ${resumen.historial}.`}
          </Texto>
          <Texto>
            <Texto peso="bold">{t("profesionales.puedeA")}</Texto> {resumen.puede}.
          </Texto>
          <Texto>
            <Texto peso="bold">{t("profesionales.hastaA")}</Texto>{" "}
            {t("profesionales.dias", { n: dias })}
          </Texto>
        </Tarjeta>
        <Texto tamanio="xs" tono="muted">
          {t("profesionales.nuncaVe")}
        </Texto>
        <Texto tamanio="xs" tono="muted">
          {t("profesionales.resumenAviso")}
        </Texto>
        {error ? <Aviso tono="error" texto={error} /> : null}
        <View style={{ flex: 1 }} />
        <Boton
          etiqueta={t("profesionales.enviar")}
          etiquetaCargando={t("profesionales.enviando")}
          grande
          cargando={enviando}
          onPress={() => void enviar()}
        />
        <Boton
          etiqueta={t("profesionales.cancelarHoja")}
          variante="secundario"
          onPress={() => setPaso("formulario")}
        />
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso volver={t("profesionales.titulo")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">
        {t("profesionales.nuevoTitulo")}
      </Texto>
      {legal === "cargando" ? null : faltaFechaNacimiento ? (
        <PedirFecha />
      ) : nutricionBloqueada ? (
        <>
          <Aviso
            tono="advertencia"
            texto={t("profesionales.errores.REQUIERE_AUTORIZACION_TUTOR")}
          />
          <View style={{ flex: 1 }} />
          <Boton
            etiqueta={t("compartir.pedirAutorizacion")}
            grande
            onPress={() => router.push("/tutor-email")}
          />
        </>
      ) : (
        <>
          <CampoTexto
            etiqueta={t("profesionales.email")}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
          />
          <EtiquetaSeccion>{t("profesionales.queCompartir")}</EtiquetaSeccion>
          <Lista>
            {SECCIONES_PROFESIONAL.filter((s) => !(s === "fotos_progreso" && esMenor)).map(
              (s, i) => (
                <Casilla
                  key={s}
                  primera={i === 0}
                  etiqueta={t(`profesionales.seccion.${s}`)}
                  marcada={secciones.includes(s)}
                  deshabilitada={!disponible(s) || (s === "fotos" && !elegidas.includes("comidas"))}
                  onCambio={(v) =>
                    setElegidas((previas) => (v ? [...previas, s] : previas.filter((p) => p !== s)))
                  }
                />
              ),
            )}
          </Lista>
          <Texto tamanio="xs" tono="muted">
            {t("profesionales.nuncaVe")}
          </Texto>
          {!conMedidas ? (
            <Texto tamanio="xs" tono="muted">
              {t("profesionales.necesitaMedidas")}
            </Texto>
          ) : null}
          {!conComidas ? (
            <Texto tamanio="xs" tono="muted">
              {t("profesionales.necesitaComidas")}
            </Texto>
          ) : null}
          {esMenor ? <Aviso texto={t("profesionales.menorAviso")} /> : null}
          <CampoTexto
            etiqueta={t("profesionales.desde")}
            ayuda={t("profesionales.desdeAyuda")}
            value={desde}
            onChangeText={(v) => setDesde(enmascararFecha(v))}
            keyboardType="number-pad"
          />
          <EtiquetaSeccion>{t("profesionales.cuantoTiempo")}</EtiquetaSeccion>
          <SelectorSegmentado
            etiqueta={t("profesionales.cuantoTiempo")}
            opciones={DIAS_DE_ACCESO.map((d) => ({
              valor: d,
              etiqueta: t("profesionales.dias", { n: d }),
            }))}
            seleccionado={dias}
            onCambio={setDias}
          />
          <Lista>
            <Casilla
              primera
              etiqueta={t("profesionales.puedeEditar")}
              marcada={editar}
              onCambio={setEditar}
            />
          </Lista>
          <Texto tamanio="xs" tono="muted">
            {t("profesionales.puedeEditarAyuda")}
          </Texto>
          {error ? <Aviso tono="error" texto={error} /> : null}
          <View style={{ flex: 1 }} />
          <Boton
            etiqueta={t("profesionales.revisar")}
            grande
            disabled={servicio === "suspendido" || !email}
            onPress={revisar}
          />
        </>
      )}
    </PantallaAcceso>
  );
}
