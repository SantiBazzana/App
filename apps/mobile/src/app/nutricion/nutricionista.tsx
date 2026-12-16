import {
  calcularEdad,
  fechaLocal,
  MAYORIA_DE_EDAD,
  textoDeConsentimiento,
  type NutricionistaDisponible,
  type SeccionNutricionista,
} from "@app/shared";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { SeccionesCompartidas } from "@/componentes/nutricion/SeccionesCompartidas";
import { Aviso, FilaLista, Lista, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { HojaConfirmar } from "@/componentes/profesionales/Piezas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { useMiNutricionista } from "@/estado/nutricionista";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { compartirConNutricionista, elegirNutricionista, nombreDe, traerNutricionistas } from "@/lib/nutricionista";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

const fecha = (iso: string) => fechaLocal(new Date(iso), zonaDelTelefono()).split("-").reverse().join("/");

function Puntos({ titulo, marca, textos }: { titulo: string; marca: string; textos: string[] }) {
  const { tokens } = useApariencia();
  return (
    <Tarjeta style={{ gap: tokens.space2 }}>
      <Texto peso="bold">{titulo}</Texto>
      {textos.map((x) => (
        <View key={x} style={{ flexDirection: "row", gap: tokens.space2 }}>
          <Texto tamanio="sm" peso="bold">{marca}</Texto>
          <Texto tamanio="sm" style={{ flexShrink: 1 }}>{x}</Texto>
        </View>
      ))}
    </Tarjeta>
  );
}

/** C-55 (mockups A2, A3, A6 y A7): elegir, ver y cortar el nutricionista del gimnasio. */
export default function NutricionistaPantalla() {
  const { tokens } = useApariencia();
  const { cadena, servicio } = useCadenaDeLaApp();
  const { otorgar, retirar, vigente: consentimientoVigente, edad } = useConsentimientos();
  const { cargando, datos, recargar } = useMiNutricionista();
  const [cambiando, setCambiando] = useState(false);
  const [lista, setLista] = useState<NutricionistaDisponible[] | null>(null);
  const [elegido, setElegido] = useState<NutricionistaDisponible | null>(null);
  const [confirmarCorte, setConfirmarCorte] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Justo después de elegir se ofrece sumar más, con todo apagado (C-55b).
  const [ofrecer, setOfrecer] = useState<string | null>(null);
  const [aSumar, setASumar] = useState<SeccionNutricionista[]>([]);
  // Lo que se quiso prender cuando el texto aceptado ya no es el vigente.
  const [porAceptar, setPorAceptar] = useState<SeccionNutricionista[] | null>(null);
  const esMenor = !!edad?.fechaNacimiento && calcularEdad(edad.fechaNacimiento, hoyIso()) < MAYORIA_DE_EDAD;
  const conMedidas = !!consentimientoVigente("medidas_corporales");

  const vinculo = datos?.vinculo?.atiende ? datos.vinculo : null;
  const eligiendo = !cargando && (!vinculo || cambiando);
  const gimnasioId = cadena?.id ?? null;

  useEffect(() => {
    if (!eligiendo || !gimnasioId) return;
    let vigente = true;
    void traerNutricionistas(gimnasioId).then((r) => {
      if (vigente) setLista(r);
    });
    return () => {
      vigente = false;
    };
  }, [eligiendo, gimnasioId]);

  const aceptar = async () => {
    if (!gimnasioId || !elegido) return;
    setOcupado(true);
    setError(null);
    const consentido = await otorgar(["registro_nutricional", "compartir_nutricionista"]);
    const r = consentido.ok ? await elegirNutricionista(gimnasioId, elegido.usuario_id) : consentido;
    setOcupado(false);
    if (!r.ok) {
      setError(r.mensaje);
      return;
    }
    setOfrecer(elegido.nombre ?? nombreDe(elegido));
    setASumar([]);
    setElegido(null);
    setCambiando(false);
    await recargar();
  };

  const compartir = async (secciones: SeccionNutricionista[]): Promise<boolean> => {
    if (!gimnasioId) return false;
    setOcupado(true);
    setError(null);
    const r = await compartirConNutricionista(gimnasioId, secciones);
    setOcupado(false);
    if (!r.ok) {
      if (r.codigo === "CONSENTIMIENTO_DESACTUALIZADO") setPorAceptar(secciones);
      else setError(r.mensaje);
      return false;
    }
    await recargar();
    return true;
  };

  const aceptarTextoNuevo = async () => {
    if (!porAceptar) return;
    setOcupado(true);
    const r = await otorgar(["compartir_nutricionista"]);
    setOcupado(false);
    const secciones = porAceptar;
    setPorAceptar(null);
    if (!r.ok) setError(r.mensaje);
    else await compartir(secciones);
  };

  const cortar = async () => {
    setOcupado(true);
    setError(null);
    const r = await retirar("compartir_nutricionista");
    setOcupado(false);
    setConfirmarCorte(false);
    if (!r.ok) setError(r.mensaje);
    await recargar();
  };

  if (ofrecer) {
    return (
      <PantallaAcceso volver={t("dieta.volver")}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("nutricionista.yaCompartis", { nombre: ofrecer })}</Texto>
        <Texto tamanio="sm" tono="muted">{t("nutricionista.yaCompartisTexto")}</Texto>
        <SeccionesCompartidas elegidas={aSumar} esMenor={esMenor} conMedidas={conMedidas} onCambio={setASumar} />
        {error ? <Aviso tono="error" texto={error} testID="error-nutricionista" /> : null}
        <Boton
          etiqueta={t("nutricionista.guardar")}
          grande
          cargando={ocupado}
          onPress={() => {
            if (aSumar.length === 0) setOfrecer(null);
            else void compartir(aSumar).then((ok) => ok && setOfrecer(null));
          }}
        />
        <Boton etiqueta={t("nutricionista.ahoraNo")} variante="fantasma" onPress={() => setOfrecer(null)} />
      </PantallaAcceso>
    );
  }

  if (elegido) {
    const nombre = elegido.nombre ?? nombreDe(elegido);
    return (
      <PantallaAcceso volver={t("nutricionista.titulo")}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("nutricionista.compartirTitulo", { nombre })}</Texto>
        <Puntos titulo={t("nutricionista.vaAVer")} marca="✓" textos={[t("nutricionista.veComidas"), t("nutricionista.veMetas")]} />
        <Puntos titulo={t("nutricionista.noVaAVer")} marca="✕" textos={[t("nutricionista.noVeFotos"), t("nutricionista.noVeEntrenos"), t("nutricionista.noVeNotas")]} />
        <Texto tamanio="sm">{t("nutricionista.puede")}</Texto>
        {error ? <Aviso tono="error" texto={error} testID="error-nutricionista" /> : null}
        <Boton etiqueta={t("nutricionista.aceptar")} grande cargando={ocupado} disabled={servicio === "suspendido"} onPress={() => void aceptar()} />
        <Boton etiqueta={t("nutricionista.ahoraNo")} variante="fantasma" onPress={() => setElegido(null)} />
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso volver={t("dieta.volver")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">
        {eligiendo ? t("nutricionista.elegiTitulo") : t("nutricionista.fila")}
      </Texto>
      {cargando ? <ActivityIndicator color={tokens.brandAccent} /> : null}
      {error ? <Aviso tono="error" texto={error} testID="error-nutricionista" /> : null}
      {eligiendo ? (
        <>
          {lista === null ? <Aviso tono="advertencia" texto={t("nutricionista.sinConexion")} /> : null}
          {lista?.length === 0 ? <Texto tono="muted">{t("nutricionista.nadie")}</Texto> : null}
          {lista && lista.length > 0 ? (
            <Lista>
              {lista.map((n, i) => (
                <FilaLista
                  key={n.usuario_id}
                  primera={i === 0}
                  titulo={nombreDe(n)}
                  subtitulo={(n.sedes ?? []).join(", ")}
                  onPress={() => setElegido(n)}
                />
              ))}
            </Lista>
          ) : null}
          <Texto tamanio="sm" tono="muted">{t("nutricionista.soloQuienElijas")}</Texto>
          {cambiando ? <Boton etiqueta={t("nutricionista.cancelar")} variante="fantasma" onPress={() => setCambiando(false)} /> : null}
        </>
      ) : vinculo ? (
        <>
          <Lista>
            <FilaLista primera titulo={nombreDe(vinculo)} subtitulo={vinculo.sedes.join(", ")} />
          </Lista>
          <Lista>
            <FilaLista primera titulo={t("nutricionista.desde")} valor={fecha(vinculo.desde)} />
            <FilaLista titulo={t("nutricionista.ultimaApertura")} valor={vinculo.ultimoAcceso ? fecha(vinculo.ultimoAcceso) : t("nutricionista.todaviaNo")} />
          </Lista>
          <Texto peso="bold">{t("nutricionista.queCompartis")}</Texto>
          <SeccionesCompartidas
            conBase
            elegidas={vinculo.secciones}
            esMenor={esMenor}
            conMedidas={conMedidas}
            deshabilitado={ocupado}
            onCambio={(s) => void compartir(s)}
          />
          <Texto tamanio="xs" tono="muted">{t("nutricionista.apagar")}</Texto>
          <Boton etiqueta={t("dieta.verTodo")} variante="secundario" onPress={() => router.push("/nutricion/mi-dieta")} />
          <Boton etiqueta={t("nutricionista.cambiar")} variante="secundario" onPress={() => setCambiando(true)} />
          <Boton etiqueta={t("nutricionista.dejar")} variante="fantasma" onPress={() => setConfirmarCorte(true)} testID="dejar-de-compartir" />
          <HojaConfirmar
            variante="primario"
            visible={porAceptar !== null}
            titulo={t("nutricionista.textoNuevoTitulo")}
            texto={textoDeConsentimiento("compartir_nutricionista").detalle.join("\n\n")}
            confirmar={t("nutricionista.textoNuevoAceptar")}
            cargando={ocupado}
            onConfirmar={() => void aceptarTextoNuevo()}
            onCancelar={() => setPorAceptar(null)}
          />
          <HojaConfirmar
            visible={confirmarCorte}
            titulo={t("nutricionista.dejarTitulo", { nombre: vinculo.nombre ?? nombreDe(vinculo) })}
            texto={t("nutricionista.dejarTexto")}
            confirmar={t("nutricionista.dejar")}
            cargando={ocupado}
            onConfirmar={() => void cortar()}
            onCancelar={() => setConfirmarCorte(false)}
          />
        </>
      ) : null}
    </PantallaAcceso>
  );
}
