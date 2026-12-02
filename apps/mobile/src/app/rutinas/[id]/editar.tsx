import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import { ActivityIndicator } from "react-native";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, EstadoCentrado, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EditorRutina } from "@/componentes/EditorRutina";
import { borradorDesdeDetalle, useBorradorRutina, useContextoRutinas, useRutina } from "@/estado/rutinas";
import { t } from "@/i18n/t";
import { codigoDeErrorRutina } from "@/lib/rutinas";
import { useApariencia } from "@/tema/apariencia";

// Editar una rutina propia (C-13 D4): el borrador arranca con la rutina guardada, una vez por rutina.
export default function EditarRutina() {
  const { tokens } = useApariencia();
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = useRutina(id);
  const { usuarioId } = useContextoRutinas();
  const { iniciar } = useBorradorRutina();
  const iniciadoPara = useRef<string | null>(null);
  const detalle = consulta.data ?? null;
  const propia = !!detalle && detalle.propietario === "socio" && detalle.usuarioId === usuarioId;

  useEffect(() => {
    if (!detalle || !propia || iniciadoPara.current === detalle.id) return;
    iniciadoPara.current = detalle.id;
    iniciar(borradorDesdeDetalle(detalle));
  }, [detalle, propia, iniciar]);

  const respaldo = { pathname: "/rutinas/[id]", params: { id: id ?? "" } } as const;
  if (consulta.isPending) {
    return (
      <PantallaEjercicios>
        <BarraNavegacion respaldo={respaldo} />
        <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />
      </PantallaEjercicios>
    );
  }
  if (!detalle || !propia) {
    const sinConexion = codigoDeErrorRutina(consulta.error) === "SIN_CONEXION";
    return (
      <PantallaEjercicios>
        <BarraNavegacion respaldo={respaldo} />
        {sinConexion ? (
          <EstadoCentrado icono="wifi-off" titulo={t("rutinas.sinConexionTitulo")} texto={t("rutinas.sinConexionTexto")} testID="sin-conexion">
            <Boton etiqueta={t("rutinas.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
          </EstadoCentrado>
        ) : (
          <EstadoCentrado icono="clipboard-remove-outline" titulo={t("rutinas.inexistenteTitulo")} texto={t("rutinas.inexistenteTexto")} testID="rutina-inexistente" />
        )}
      </PantallaEjercicios>
    );
  }
  if (iniciadoPara.current !== detalle.id) return null;
  return <EditorRutina titulo={t("editorRutina.tituloEditar")} respaldo={respaldo} />;
}
