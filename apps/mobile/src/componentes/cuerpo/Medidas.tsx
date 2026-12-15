import {
  MEDIDAS_FIJAS,
  mostrarPeso,
  PERIODOS_CUERPO,
  puntosDeMedida,
  puntosDelPeriodo,
  redondear,
  variacionDelPeriodo,
  type MedicionCorporal,
  type MedidaFija,
  type PeriodoCuerpo,
  type UnidadPeso,
} from "@app/shared";
import { useState } from "react";
import { View } from "react-native";
import { EstadoVacio, FilaLista, Lista, SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { ChipOpcion } from "@/componentes/Ejercicios";
import { GraficoLinea } from "@/componentes/progreso/Graficos";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { fechaDeCuerpo, type DatosCuerpo } from "@/lib/cuerpo";

import { useApariencia } from "@/tema/apariencia";

/** Cuerpo › Medidas (C-34, mockups B): gráfico por medida y período, variación e historial. */

type Eleccion = { fija: MedidaFija } | { zona: string };
const mismaEleccion = (a: Eleccion, b: Eleccion) => ("fija" in a && "fija" in b ? a.fija === b.fija : "zona" in a && "zona" in b && a.zona === b.zona);

const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

export function Medidas({
  datos,
  unidadPeso,
  hoy,
  onNueva,
  onEditar,
  onZonas,
}: {
  datos: DatosCuerpo;
  unidadPeso: UnidadPeso;
  hoy: string;
  onNueva: () => void;
  onEditar: (m: MedicionCorporal) => void;
  onZonas: () => void;
}) {
  const { tokens } = useApariencia();
  const [eleccion, setEleccion] = useState<Eleccion>({ fija: "peso_kg" });
  const [periodo, setPeriodo] = useState<PeriodoCuerpo>("6m");

  const zonasActivas = datos.zonas.filter((z) => !z.archivada);
  const zonaElegida = "zona" in eleccion ? zonasActivas.find((z) => z.id === eleccion.zona) : undefined;
  const valida: Eleccion = "zona" in eleccion && !zonaElegida ? { fija: "peso_kg" } : eleccion;

  const unidad = (): string => {
    if ("zona" in valida) return t(zonaElegida?.tipo === "pliegue" ? "cuerpo.unidades.mm" : "cuerpo.unidades.cm");
    if (valida.fija === "peso_kg") return t(`cuerpo.unidades.${unidadPeso}`);
    return t(valida.fija === "grasa_pct" ? "cuerpo.unidades.pct" : "cuerpo.unidades.cm");
  };
  const aMostrar = (v: number) => (!("zona" in valida) && valida.fija === "peso_kg" ? mostrarPeso(v, unidadPeso) : redondear(v, 1));
  const texto = (v: number) => `${decimal.format(aMostrar(v))} ${unidad()}`;
  const nombre = "zona" in valida ? (zonaElegida?.nombre ?? "") : t(`cuerpo.fijas.${valida.fija}`);

  const todos = puntosDeMedida({ mediciones: datos.mediciones, valoresDeZona: datos.valoresDeZona }, valida);
  const puntos = puntosDelPeriodo(todos, periodo, hoy);
  const variacion = variacionDelPeriodo(todos, periodo, hoy);
  const signo = (v: number) => `${v > 0 ? "+" : ""}${decimal.format(aMostrar(v))} ${unidad()}`;

  if (datos.mediciones.length === 0) {
    return (
      <View style={{ gap: tokens.space4 }}>
        <EstadoVacio icono={null} titulo={t("cuerpo.sinMedidasTitulo")} texto={t("cuerpo.sinMedidasTexto")}>
          <Boton etiqueta={t("cuerpo.nuevaMedicion")} grande onPress={onNueva} testID="nueva-medicion" />
        </EstadoVacio>
        <Boton etiqueta={t("cuerpo.administrarZonas")} variante="secundario" onPress={onZonas} testID="administrar-zonas" />
      </View>
    );
  }

  const ultimo = puntos[puntos.length - 1];
  return (
    <View style={{ gap: tokens.space4 }}>
      <Boton etiqueta={t("cuerpo.nuevaMedicion")} grande onPress={onNueva} testID="nueva-medicion" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }} accessibilityLabel={t("cuerpo.medida")}>
        {MEDIDAS_FIJAS.map((m) => (
          <ChipOpcion key={m} texto={t(`cuerpo.fijas.${m}`)} elegido={mismaEleccion(valida, { fija: m })} onPress={() => setEleccion({ fija: m })} />
        ))}
        {zonasActivas.map((z) => (
          <ChipOpcion key={z.id} texto={z.nombre} elegido={mismaEleccion(valida, { zona: z.id })} onPress={() => setEleccion({ zona: z.id })} />
        ))}
      </View>

      <Tarjeta testID="tarjeta-evolucion">
        <Texto peso="bold" accessibilityRole="header">{nombre}</Texto>
        {ultimo ? <Texto tamanio="2xl" peso="bold" testID="ultimo-valor">{texto(ultimo.valor)}</Texto> : null}
        {variacion !== null ? (
          <Texto tamanio="sm" tono="muted" testID="variacion">{t("cuerpo.variacionPeriodo", { variacion: signo(variacion) })}</Texto>
        ) : (
          <Texto tamanio="sm" tono="muted">{puntos.length === 0 ? t("cuerpo.sinPuntos") : t("cuerpo.unSoloPunto")}</Texto>
        )}
        {puntos.length >= 2 ? (
          <GraficoLinea
            valores={puntos.map((p) => aMostrar(p.valor))}
            etiquetas={puntos.map((p, i) => (i === 0 || i === puntos.length - 1 ? fechaDeCuerpo(p.fecha) : ""))}
            formatoEje={(v) => decimal.format(v)}
            formatoValor={(v) => `${decimal.format(v)} ${unidad()}`}
            descripcion={t("cuerpo.graficoDescripcion", { medida: nombre, n: puntos.length, ultimo: ultimo ? texto(ultimo.valor) : "" })}
            testID="grafico-cuerpo"
          />
        ) : null}
        <SelectorSegmentado
          etiqueta={t("cuerpo.periodo")}
          opciones={PERIODOS_CUERPO.map((v) => ({ valor: v, etiqueta: t(`cuerpo.periodos.${v}`) }))}
          seleccionado={periodo}
          onCambio={setPeriodo}
        />
      </Tarjeta>

      <View style={{ gap: tokens.space2 }}>
        <Texto peso="bold" accessibilityRole="header">{t("cuerpo.historial")}</Texto>
        <Lista>
          {[...datos.mediciones].reverse().map((m, i) => (
            <FilaLista
              key={m.id}
              primera={i === 0}
              titulo={fechaDeCuerpo(m.fecha)}
              subtitulo={resumen(m, unidadPeso)}
              onPress={() => onEditar(m)}
              testID={`medicion-${m.fecha}`}
            />
          ))}
        </Lista>
      </View>
      <Boton etiqueta={t("cuerpo.administrarZonas")} variante="secundario" onPress={onZonas} testID="administrar-zonas" />
    </View>
  );
}

function resumen(m: MedicionCorporal, unidadPeso: UnidadPeso): string {
  const partes: string[] = [];
  if (m.peso_kg !== null) partes.push(`${decimal.format(mostrarPeso(m.peso_kg, unidadPeso))} ${t(`cuerpo.unidades.${unidadPeso}`)}`);
  if (m.grasa_pct !== null) partes.push(`${decimal.format(m.grasa_pct)} %`);
  for (const clave of ["cintura_cm", "cadera_cm", "brazo_cm", "pierna_cm"] as const) {
    const v = m[clave];
    if (v !== null) partes.push(`${t(`cuerpo.fijas.${clave}`)} ${decimal.format(v)} cm`);
  }
  return partes.join(" · ") || "—";
}
