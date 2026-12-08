import { router } from "expo-router";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EncabezadoSeccion, FilaLista, Lista, SeccionVacia } from "@/componentes/nutricion/Lista";
import { Texto } from "@/componentes/Texto";
import { useMisAlimentos, useMisRecetas } from "@/estado/propios";
import { t } from "@/i18n/t";
import { formatoKcal, textoPorcionesReceta } from "@/lib/diario";
import { detalleAlimentoPropio } from "@/lib/propios";
import { useApariencia } from "@/tema/apariencia";

/** Mis alimentos y recetas (C-24, D5, mockup 2 y 3): las recetas y los alimentos propios, para crear, editar y dar de baja. */

export default function MisAlimentos() {
  const { tokens } = useApariencia();
  const alimentos = useMisAlimentos();
  const recetas = useMisRecetas();
  const crearReceta = () => router.push("/nutricion/receta");
  const crearAlimento = () => router.push("/nutricion/alimento-propio");

  const cargando = alimentos.isPending || recetas.isPending;
  const error = (!!alimentos.error && !alimentos.data) || (!!recetas.error && !recetas.data);

  return (
    <PantallaEjercicios testID="pantalla-mis-alimentos">
      <BarraNavegacion respaldo="/nutricion" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space8 }}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("propios.titulo")}</Texto>
        {cargando ? (
          <ActivityIndicator color={tokens.brandAccent} />
        ) : error ? (
          <View style={{ gap: tokens.space3 }}>
            <Aviso tono="error" texto={t("propios.errorCarga")} testID="error-mis-alimentos" />
            <Boton
              etiqueta={t("propios.reintentar")}
              variante="secundario"
              onPress={() => {
                void alimentos.refetch();
                void recetas.refetch();
              }}
            />
          </View>
        ) : (
          <>
            {recetas.data && recetas.data.length > 0 ? (
              <>
                <EncabezadoSeccion titulo={t("propios.recetas")} accion={t("propios.crearReceta")} onAccion={crearReceta} testID="crear-receta" />
                <Lista testID="lista-recetas">
                  {recetas.data.map((r, i) => (
                    <FilaLista
                      key={r.id}
                      primera={i === 0}
                      titulo={r.nombre}
                      detalle={t("propios.recetaFila", { porciones: textoPorcionesReceta(r.porciones), kcal: formatoKcal(r.kcal) })}
                      onPress={() => router.push({ pathname: "/nutricion/receta", params: { id: r.id } })}
                      testID={`receta-${r.id}`}
                    />
                  ))}
                </Lista>
              </>
            ) : (
              <>
                <EncabezadoSeccion titulo={t("propios.recetas")} />
                <SeccionVacia
                  titulo={t("propios.recetasVaciasTitulo")}
                  texto={t("propios.recetasVaciasTexto")}
                  accion={t("propios.crearReceta")}
                  onAccion={crearReceta}
                  testID="recetas-vacias"
                />
              </>
            )}
            {alimentos.data && alimentos.data.length > 0 ? (
              <>
                <EncabezadoSeccion titulo={t("propios.alimentos")} accion={t("propios.crearAlimento")} onAccion={crearAlimento} testID="crear-alimento" />
                <Lista testID="lista-alimentos">
                  {alimentos.data.map((a, i) => (
                    <FilaLista
                      key={a.id}
                      primera={i === 0}
                      titulo={a.nombre}
                      detalle={detalleAlimentoPropio(a)}
                      onPress={() => router.push({ pathname: "/nutricion/alimento-propio", params: { id: a.id } })}
                      testID={`alimento-propio-${a.id}`}
                    />
                  ))}
                </Lista>
              </>
            ) : (
              <>
                <EncabezadoSeccion titulo={t("propios.alimentos")} />
                <SeccionVacia
                  titulo={t("propios.alimentosVaciosTitulo")}
                  texto={t("propios.alimentosVaciosTexto")}
                  accion={t("propios.crearAlimento")}
                  onAccion={crearAlimento}
                  testID="alimentos-vacios"
                />
              </>
            )}
          </>
        )}
      </ScrollView>
    </PantallaEjercicios>
  );
}
