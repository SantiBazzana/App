import {
  MEDIDAS_FIJAS,
  medicionSchema,
  mostrarPeso,
  pesoIngresadoAKg,
  RANGOS_MEDIDA,
  type MedicionCorporal,
  type MedidaFija,
  type UnidadPeso,
  type ValorDeZona,
} from "@app/shared";
import { useState } from "react";
import { View } from "react-native";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Dialogo, Hoja } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { borrarMedicion, guardarMedicion, type Zona } from "@/lib/cuerpo";
import { hoyIso } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/** Hoja «Nueva medición» / «Editar medición» (C-34, mockups B): medidas fijas, zonas propias, fecha y nota. */

const aTexto = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v).replace(".", ","));
const aNumero = (texto: string): number | null | "mal" => {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : "mal";
};

const UNIDAD_FIJA: Record<MedidaFija, "kg" | "pct" | "cm"> = { peso_kg: "kg", grasa_pct: "pct", cintura_cm: "cm", cadera_cm: "cm", brazo_cm: "cm", pierna_cm: "cm" };

export function NuevaMedicion({
  visible,
  gimnasioId,
  unidadPeso,
  zonas,
  medicion,
  valoresDeZona,
  onCerrar,
  onGuardada,
}: {
  visible: boolean;
  gimnasioId: string;
  unidadPeso: UnidadPeso;
  /** Solo las activas. */
  zonas: readonly Zona[];
  /** Si viene, se edita esa fecha. */
  medicion: MedicionCorporal | null;
  valoresDeZona: readonly ValorDeZona[];
  onCerrar: () => void;
  onGuardada: () => void;
}) {
  const { tokens } = useApariencia();
  const [campos, setCampos] = useState<Record<string, string>>(() => iniciales(medicion, valoresDeZona, unidadPeso));
  const [fecha, setFecha] = useState(medicion?.fecha ?? hoyIso());
  const [nota, setNota] = useState(medicion?.nota ?? "");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);

  const etiquetaFija = (m: MedidaFija) => `${t(`cuerpo.fijas.${m}`)} (${unidadDe(m, unidadPeso)})`;

  const guardar = async () => {
    setError(null);
    const valores: Record<string, number | null> = {};
    const zonasValores: Record<string, number | null> = {};
    for (const m of MEDIDAS_FIJAS) {
      const n = aNumero(campos[m] ?? "");
      if (n === "mal") return setError(t("erroresCuerpo.VALOR_FUERA_DE_RANGO"));
      valores[m] = n === null ? null : m === "peso_kg" ? pesoIngresadoAKg(n, unidadPeso) : n;
    }
    for (const z of zonas) {
      const n = aNumero(campos[z.id] ?? "");
      if (n === "mal") return setError(t("erroresCuerpo.VALOR_FUERA_DE_RANGO"));
      const { min, max } = z.tipo === "pliegue" ? RANGOS_MEDIDA.pliegue_mm : RANGOS_MEDIDA.perimetro_cm;
      if (n !== null && (n < min || n > max)) return setError(t("cuerpo.valorInvalido", { medida: z.nombre, min, max }));
      zonasValores[z.id] = n;
    }
    const analizada = medicionSchema.safeParse({ fecha, ...valores, zonas: zonasValores, nota: nota.trim() || null });
    if (!analizada.success) {
      const vacia = analizada.error.issues.some((i) => i.message === "MEDIDA_VACIA");
      return setError(vacia ? t("cuerpo.sinValores") : t("erroresCuerpo.VALOR_FUERA_DE_RANGO"));
    }
    setGuardando(true);
    const r = await guardarMedicion(gimnasioId, analizada.data);
    setGuardando(false);
    if (!r.ok) return setError(r.mensaje);
    onGuardada();
  };

  const borrar = async () => {
    if (!medicion) return;
    setBorrando(true);
    const r = await borrarMedicion(medicion.id);
    setBorrando(false);
    setConfirmarBorrado(false);
    if (!r.ok) return setError(r.mensaje);
    onGuardada();
  };

  const campo = (clave: string, etiqueta: string) => (
    <CampoTexto
      key={clave}
      etiqueta={etiqueta}
      value={campos[clave] ?? ""}
      onChangeText={(v) => setCampos((c) => ({ ...c, [clave]: v }))}
      keyboardType="decimal-pad"
      testID={`campo-${clave}`}
    />
  );

  return (
    <>
      <Hoja
        visible={visible}
        onCerrar={onCerrar}
        titulo={t(medicion ? "cuerpo.editarMedicion" : "cuerpo.nuevaMedicion")}
        testID="hoja-medicion"
        pie={
          <View style={{ gap: tokens.space2 }}>
            <Boton etiqueta={t("cuerpo.guardar")} cargando={guardando} etiquetaCargando={t("cuerpo.guardando")} onPress={() => void guardar()} testID="guardar-medicion" />
            {medicion ? <Boton etiqueta={t("cuerpo.borrar")} variante="peligro" onPress={() => setConfirmarBorrado(true)} testID="borrar-medicion" /> : null}
          </View>
        }
      >
        {error ? <Aviso tono="error" texto={error} testID="error-medicion" /> : null}
        <CampoTexto etiqueta={t("cuerpo.fecha")} value={fecha} onChangeText={setFecha} autoCapitalize="none" ayuda="AAAA-MM-DD" testID="campo-fecha" editable={!medicion} />
        {MEDIDAS_FIJAS.map((m) => campo(m, etiquetaFija(m)))}
        {zonas.length > 0 ? <Texto tamanio="sm" peso="semibold" tono="muted">{t("cuerpo.zonas")}</Texto> : null}
        {zonas.map((z) => campo(z.id, `${z.nombre} (${t(z.tipo === "pliegue" ? "cuerpo.unidades.mm" : "cuerpo.unidades.cm")})`))}
        <CampoTexto etiqueta={t("cuerpo.nota")} ayuda={t("cuerpo.notaAyuda")} value={nota} onChangeText={setNota} multiline maxLength={280} testID="campo-nota" />
      </Hoja>
      <Dialogo
        visible={confirmarBorrado}
        titulo={t("cuerpo.borrarTitulo")}
        texto={t("cuerpo.borrarTexto")}
        confirmar={t("cuerpo.borrarConfirmar")}
        cargando={borrando}
        onConfirmar={() => void borrar()}
        onCancelar={() => setConfirmarBorrado(false)}
      />
    </>
  );
}

function unidadDe(m: MedidaFija, unidadPeso: UnidadPeso): string {
  const u = UNIDAD_FIJA[m];
  return u === "kg" ? t(`cuerpo.unidades.${unidadPeso}`) : t(`cuerpo.unidades.${u}`);
}

function iniciales(medicion: MedicionCorporal | null, valoresDeZona: readonly ValorDeZona[], unidadPeso: UnidadPeso): Record<string, string> {
  if (!medicion) return {};
  const campos: Record<string, string> = {};
  for (const m of MEDIDAS_FIJAS) {
    const v = medicion[m];
    campos[m] = aTexto(m === "peso_kg" && v !== null ? mostrarPeso(v, unidadPeso) : v);
  }
  for (const v of valoresDeZona) if (v.medida_id === medicion.id) campos[v.zona_id] = aTexto(v.valor);
  return campos;
}
