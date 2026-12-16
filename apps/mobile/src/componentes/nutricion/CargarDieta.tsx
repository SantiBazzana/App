import { comidaCargable, diaDeSemana, type DiaDeDieta, type ItemDeDieta, type MomentoComida } from "@app/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { Boton } from "@/componentes/Boton";
import { HojaConfirmar } from "@/componentes/profesionales/Piezas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { invalidarDia } from "@/estado/diario";
import { useContextoEjercicios } from "@/estado/ejercicios";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { cargarComidaDeDieta, deshacerCargaDeDieta } from "@/lib/nutricionista";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

/** C-55b (mockups B1 a B5): una comida de la dieta al diario de hoy con un toque. */

const MS_PARA_DESHACER = 10_000;

interface AvisoDeCargaDatos {
  titulo: string;
  detalle: string | null;
  cargaId: string | null;
  clave: string | null;
}

const claveDe = (dia: DiaDeDieta, momento: MomentoComida) => `${dia}-${momento}`;

const hora = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { timeZone: zonaDelTelefono(), hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

export function useCargaDeDieta() {
  const { cadena } = useCadenaDeLaApp();
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [cargadas, setCargadas] = useState<string[]>([]);
  const [aviso, setAviso] = useState<AvisoDeCargaDatos | null>(null);
  const [repetir, setRepetir] = useState<{ dia: DiaDeDieta; momento: MomentoComida; hora: string } | null>(null);

  useEffect(() => {
    if (!aviso) return;
    const id = setTimeout(() => setAviso(null), MS_PARA_DESHACER);
    return () => clearTimeout(id);
  }, [aviso]);

  const refrescar = () => invalidarDia(cliente, gimnasioId, usuarioId, hoyIso());

  const cargar = async (dia: DiaDeDieta, momento: MomentoComida, otraVez = false) => {
    if (!cadena) return;
    const clave = claveDe(dia, momento);
    setOcupada(clave);
    setAviso(null);
    const r = await cargarComidaDeDieta(cadena.id, dia, momento, otraVez);
    setOcupada(null);
    setRepetir(null);
    if (!r.ok) {
      setAviso({ titulo: t("dieta.noCargada"), detalle: r.mensaje, cargaId: null, clave: null });
      return;
    }
    if (r.carga.resultado === "YA_CARGADA") {
      setRepetir({ dia, momento, hora: hora(r.carga.cargadaEn) });
      return;
    }
    setCargadas((c) => [...c, clave]);
    setAviso({
      titulo: t(`dieta.cargada.${momento}`),
      detalle: r.carga.salteados.length > 0 ? t("dieta.salteados", { items: r.carga.salteados.join(", ") }) : null,
      cargaId: r.carga.cargaId,
      clave,
    });
    refrescar();
  };

  const deshacer = async () => {
    if (!aviso?.cargaId) return;
    const { cargaId, clave } = aviso;
    setAviso(null);
    const r = await deshacerCargaDeDieta(cargaId);
    if (!r.ok) {
      setAviso({ titulo: r.mensaje, detalle: null, cargaId: null, clave: null });
      return;
    }
    setCargadas((c) => c.filter((x) => x !== clave));
    setAviso({ titulo: t("dieta.deshecho"), detalle: null, cargaId: null, clave: null });
    refrescar();
  };

  return { ocupada, cargadas, aviso, repetir, cargar, deshacer, cancelarRepetir: () => setRepetir(null) };
}

export type CargaDeDietaEnPantalla = ReturnType<typeof useCargaDeDieta>;

export function BotonCargar(props: {
  carga: CargaDeDietaEnPantalla;
  dia: DiaDeDieta;
  momento: MomentoComida;
  items: readonly ItemDeDieta[];
  primario?: boolean;
}) {
  const { carga, dia, momento } = props;
  if (!comidaCargable(props.items)) return null;
  const clave = claveDe(dia, momento);
  if (carga.cargadas.includes(clave)) {
    return <Texto tamanio="sm" peso="semibold" tono="acento">✓ {t("dieta.cargadoHoy")}</Texto>;
  }
  return (
    <Boton
      etiqueta={t(dia === diaDeSemana(hoyIso()) ? "dieta.cargar" : "dieta.cargarHoy")}
      variante={props.primario ? "primario" : "secundario"}
      cargando={carga.ocupada === clave}
      disabled={carga.ocupada !== null}
      onPress={() => void carga.cargar(dia, momento)}
      testID={`cargar-${momento}`}
    />
  );
}

export function AvisoDeCarga({ carga }: { carga: CargaDeDietaEnPantalla }) {
  const { tokens } = useApariencia();
  const aviso = carga.aviso;
  if (!aviso) return null;
  return (
    <View
      accessibilityRole="alert"
      testID="aviso-carga"
      style={{
        position: "absolute",
        left: tokens.space4,
        right: tokens.space4,
        bottom: tokens.space3,
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        paddingVertical: tokens.space2,
        paddingHorizontal: tokens.space4,
        borderRadius: tokens.radiusMd,
        backgroundColor: tokens.colorText,
      }}
    >
      <View style={{ flex: 1 }}>
        <Texto tamanio="sm" peso="semibold" style={{ color: tokens.colorBg }}>{aviso.titulo}</Texto>
        {aviso.detalle ? <Texto tamanio="xs" style={{ color: tokens.colorBg }}>{aviso.detalle}</Texto> : null}
      </View>
      {aviso.cargaId ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => void carga.deshacer()}
          testID="deshacer-carga"
          style={{ minHeight: tokens.touchMin, justifyContent: "center" }}
        >
          <Texto tamanio="sm" peso="bold" style={{ color: tokens.brandAccent }}>{t("dieta.deshacer")}</Texto>
        </Pressable>
      ) : null}
    </View>
  );
}

export function HojaRepetirCarga({ carga }: { carga: CargaDeDietaEnPantalla }) {
  const r = carga.repetir;
  return (
    <HojaConfirmar
      variante="primario"
      visible={r !== null}
      titulo={r ? t(`dieta.repetir.${r.momento}`) : ""}
      texto={r ? t("dieta.repetirTexto", { hora: r.hora }) : ""}
      confirmar={t("dieta.repetirConfirmar")}
      cargando={carga.ocupada !== null}
      onConfirmar={() => {
        if (r) void carga.cargar(r.dia, r.momento, true);
      }}
      onCancelar={carga.cancelarRepetir}
    />
  );
}
