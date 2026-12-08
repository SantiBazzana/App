import { FilaLista, Lista } from "@/componentes/Basicos";
import { useEstadoSincronizacion } from "@/estado/offline";
import { t } from "@/i18n/t";

// C-25: piezas compartidas por "Exportar mis datos" y "Borrar mi cuenta".

/** Cantidad de entrenamientos del teléfono que el servidor todavía no tiene (spec "Datos sin sincronizar"). */
export function usePendientesSinSincronizar(): number {
  const { data } = useEstadoSincronizacion();
  return (data?.pendientes ?? 0) + (data?.rechazados ?? 0);
}

export function textoPendientes(n: number): string {
  return n === 1 ? t("datosTitular.pendientesTitulo", { n }) : t("datosTitular.pendientesTituloPlural", { n });
}

/** Qué incluye el archivo (mockup 2), compartido con el primer paso del borrado. */
export function ListaQueIncluye() {
  return (
    <Lista>
      <FilaLista primera titulo={t("datosTitular.incluyeEntrenamientos")} subtitulo={t("datosTitular.incluyeEntrenamientosTexto")} />
      <FilaLista titulo={t("datosTitular.incluyeNutricion")} subtitulo={t("datosTitular.incluyeNutricionTexto")} />
      <FilaLista titulo={t("datosTitular.incluyePerfil")} subtitulo={t("datosTitular.incluyePerfilTexto")} />
      <FilaLista titulo={t("datosTitular.incluyeFotos")} subtitulo={t("datosTitular.incluyeFotosTexto")} />
    </Lista>
  );
}

