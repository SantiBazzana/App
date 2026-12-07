import { diferenciaDeMacrosNotable, redondear, type MetaEditada, type MetasNutricionales, type Objetivo, type ParametrosDeMeta } from "@app/shared";
import { useState } from "react";
import { View } from "react-native";
import { Aviso, Interruptor, SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { useGuardarMetas } from "@/estado/metas";
import { t } from "@/i18n/t";
import { leerValores, numeroTipeado, sumaTipeada, valoresDeMeta, type ValoresIniciales, type ValoresTexto } from "@/lib/formulario-metas";
import { armarConfiguracion, type PerfilParaMetas } from "@/lib/metas";
import { useApariencia } from "@/tema/apariencia";
import { ConPie, Enlace, FilaValor } from "./Piezas";

/**
 * "Tus metas" (C-22, D3-A y D5): valores editables, suma de los macros, metas distintas para
 * días de entreno y de descanso, y guardar. Se usa al final del cuestionario y al editar.
 */

type Cual = "todos" | "entreno" | "descanso";
type Campo = keyof ValoresTexto;


const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

const CAMPOS_CALCULADOS: readonly Campo[] = ["kcal", "proteinasG", "carbohidratosG", "grasasG"];

function difiereDe(v: ValoresTexto, calculadas: MetasNutricionales): boolean {
  return CAMPOS_CALCULADOS.some((c) => numeroTipeado(v[c]) !== calculadas[c as keyof MetasNutricionales]);
}

export function EditorMetas({
  inicial,
  calculadas,
  parametros,
  objetivo,
  editadaAntes,
  perfil,
  onVolverACalcular,
  onGuardado,
}: {
  inicial: ValoresIniciales;
  /** Valores del cálculo, para "Restablecer" y para saber si se editaron; null si no se pueden calcular. */
  calculadas: MetasNutricionales | null;
  parametros: ParametrosDeMeta | null;
  objetivo: Objetivo;
  /** La meta guardada ya era manual (sin cálculo para comparar). */
  editadaAntes: boolean;
  perfil: Partial<PerfilParaMetas>;
  onVolverACalcular: () => void;
  onGuardado: () => void;
}) {
  const { tokens } = useApariencia();
  const guardar = useGuardarMetas();
  const [distintas, setDistintas] = useState(inicial.distintas);
  const [valores, setValores] = useState<Record<Cual, ValoresTexto>>({ todos: inicial.todos, entreno: inicial.entreno, descanso: inicial.descanso });
  const [pestana, setPestana] = useState<"entreno" | "descanso">("entreno");
  const [errores, setErrores] = useState<Partial<Record<Cual, Partial<Record<Campo, true>>>>>({});
  const [errorGuardar, setErrorGuardar] = useState<{ codigo: string; mensaje: string } | null>(null);

  const cual: Cual = distintas ? pestana : "todos";
  const actual = valores[cual];
  const erroresActual = errores[cual] ?? {};

  const cambiar = (campo: Campo, v: string) => {
    setValores((prev) => ({ ...prev, [cual]: { ...prev[cual], [campo]: v } }));
    setErrores((prev) => ({ ...prev, [cual]: { ...prev[cual], [campo]: undefined } }));
  };

  const alternarDistintas = (v: boolean) => {
    // D3-A: el par arranca con los valores de la meta única; al volver, la única toma la de entreno.
    setValores((prev) => (v ? { ...prev, entreno: prev.todos, descanso: prev.todos } : { ...prev, todos: prev.entreno }));
    setErrores({});
    setPestana("entreno");
    setDistintas(v);
  };

  const restablecer = () => {
    if (!calculadas) return;
    setValores((prev) => ({ ...prev, [cual]: { ...valoresDeMeta(calculadas), aguaMl: prev[cual].aguaMl } }));
    setErrores((prev) => ({ ...prev, [cual]: {} }));
  };

  const onGuardar = async () => {
    setErrorGuardar(null);
    const cuales: Cual[] = distintas ? ["entreno", "descanso"] : ["todos"];
    const leidos = cuales.map((c) => [c, leerValores(valores[c])] as const);
    const nuevosErrores: Partial<Record<Cual, Partial<Record<Campo, true>>>> = {};
    for (const [c, r] of leidos) if (!r.ok) nuevosErrores[c] = r.errores;
    setErrores(nuevosErrores);
    const conError = cuales.find((c) => nuevosErrores[c]);
    if (conError) {
      if (conError !== "todos") setPestana(conError);
      return;
    }
    const leidas = new Map<Cual, MetaEditada>();
    for (const [c, r] of leidos) if (r.ok) leidas.set(c, r.meta);
    const primera = leidas.get(cuales[0]!)!;
    const meta = (c: Cual) => leidas.get(c) ?? primera;
    const editada = calculadas ? cuales.some((c) => difiereDe(valores[c], calculadas)) : editadaAntes;
    const config = armarConfiguracion({
      objetivo,
      editada,
      parametros,
      distintas,
      todos: meta("todos"),
      entreno: meta("entreno"),
      descanso: meta("descanso"),
    });
    const r = await guardar.mutateAsync({ config, perfil });
    if (r.ok) onGuardado();
    else setErrorGuardar({ codigo: r.codigo, mensaje: r.mensaje });
  };

  const kcal = numeroTipeado(actual.kcal);
  const suma = sumaTipeada(actual);
  const macros = { proteinasG: numeroTipeado(actual.proteinasG) ?? 0, carbohidratosG: numeroTipeado(actual.carbohidratosG) ?? 0, grasasG: numeroTipeado(actual.grasasG) ?? 0 };
  const avisoMacros = kcal !== null && kcal > 0 && diferenciaDeMacrosNotable(kcal, macros);
  const proteinaPorKg = parametros && macros.proteinasG > 0 ? redondear(macros.proteinasG / parametros.pesoKg, 1) : null;
  const porcentajeGrasas = kcal && macros.grasasG > 0 ? Math.round(((macros.grasasG * 9) / kcal) * 100) : null;
  const error = (campo: Campo) => {
    if (!erroresActual[campo]) return undefined;
    if (campo === "kcal") return t("metas.errores.kcal");
    if (campo === "aguaMl") return t("metas.errores.agua");
    return t("metas.errores.macro");
  };

  return (
    <ConPie
      pie={
        <>
          {errorGuardar ? <Aviso tono="error" titulo={t("metas.errorGuardarTitulo")} texto={errorGuardar.mensaje} testID="error-guardar-metas" /> : null}
          <Boton
            etiqueta={errorGuardar?.codigo === "SIN_CONEXION" ? t("nutricion.reintentar") : t("metas.guardar")}
            etiquetaCargando={t("metas.guardando")}
            cargando={guardar.isPending}
            grande
            onPress={() => void onGuardar()}
            testID="guardar-metas"
          />
        </>
      }
    >
      <Aviso texto={t("metas.avisoReferencia")} />
      {distintas ? (
        <SelectorSegmentado
          etiqueta={t("metas.distintas")}
          opciones={[
            { valor: "entreno", etiqueta: t("metas.diasEntreno") },
            { valor: "descanso", etiqueta: t("metas.diasDescanso") },
          ]}
          seleccionado={pestana}
          onCambio={setPestana}
        />
      ) : null}
      <Tarjeta>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: tokens.space2 }}>
          <Texto peso="bold" accessibilityRole="header">{distintas ? t(pestana === "entreno" ? "metas.diasEntreno" : "metas.diasDescanso") : t("metas.porDia")}</Texto>
          <Enlace texto={t("metas.volverACalcular")} icono="refresh" onPress={onVolverACalcular} testID="volver-a-calcular" />
        </View>
        <FilaValor etiqueta={t("metas.calorias")} unidad={t("nutricion.kcal")} valor={actual.kcal} onCambio={(v) => cambiar("kcal", v)} error={error("kcal")} testID="campo-kcal" />
        <FilaValor
          etiqueta={t("metas.proteinas")}
          detalle={proteinaPorKg !== null ? t("metas.gPorKg", { n: decimal.format(proteinaPorKg) }) : undefined}
          color={tokens.macroProtein}
          unidad="g"
          valor={actual.proteinasG}
          onCambio={(v) => cambiar("proteinasG", v)}
          error={error("proteinasG")}
          testID="campo-proteinas"
        />
        <FilaValor
          etiqueta={t("metas.carbohidratos")}
          color={tokens.macroCarbs}
          unidad="g"
          valor={actual.carbohidratosG}
          onCambio={(v) => cambiar("carbohidratosG", v)}
          error={error("carbohidratosG")}
          testID="campo-carbohidratos"
        />
        <FilaValor
          etiqueta={t("metas.grasas")}
          detalle={porcentajeGrasas !== null ? t("metas.porcentaje", { n: porcentajeGrasas }) : undefined}
          color={tokens.macroFat}
          unidad="g"
          valor={actual.grasasG}
          onCambio={(v) => cambiar("grasasG", v)}
          error={error("grasasG")}
          testID="campo-grasas"
        />
        <FilaValor etiqueta={t("metas.agua")} detalle={t("metas.opcional")} unidad="ml" valor={actual.aguaMl} onCambio={(v) => cambiar("aguaMl", v)} error={error("aguaMl")} testID="campo-agua" />
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingTop: tokens.space2, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
          <Texto tamanio="sm" tono="muted">{t("metas.suman")}</Texto>
          <Texto tamanio="sm" peso="bold" testID="suma-macros">{t("metas.sumanKcal", { kcal: miles.format(suma) })}</Texto>
        </View>
        {calculadas && distintas ? <Enlace texto={t("metas.restablecer")} onPress={restablecer} testID="restablecer" /> : null}
      </Tarjeta>
      {avisoMacros && kcal !== null ? (
        <Aviso
          tono="advertencia"
          titulo={suma < kcal ? t("metas.avisoMacrosTitulo") : t("metas.avisoMacrosTituloExceso")}
          texto={t("metas.avisoMacros", { suma: miles.format(suma), kcal: miles.format(kcal) })}
          testID="aviso-macros"
        />
      ) : null}
      <Tarjeta style={{ flexDirection: "row", alignItems: "center" }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Texto peso="semibold">{t("metas.distintas")}</Texto>
          <Texto tamanio="sm" tono="muted">{t("metas.distintasSub")}</Texto>
        </View>
        <Interruptor etiqueta={t("metas.distintas")} valor={distintas} onCambio={alternarDistintas} testID="metas-distintas" />
      </Tarjeta>
      {calculadas && !distintas ? <Enlace texto={t("metas.restablecer")} onPress={restablecer} testID="restablecer" /> : null}
    </ConPie>
  );
}

