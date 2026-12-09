import { BotonIcono } from "@/componentes/Ejercicios";
import { useFavorito } from "@/estado/comidas-guardadas";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import type { RefFavorito } from "@/lib/comidas-guardadas";

/** Estrella de favorito en la barra del detalle de un alimento o una receta (C-53, mockup 2 y 4). */
export function EstrellaFavorito({ referencia }: { referencia: RefFavorito | null }) {
  const conectado = useHayRed();
  const { esFavorito, conocido, alternar } = useFavorito(referencia);
  if (referencia === null) return null;
  return (
    <BotonIcono
      icono={esFavorito ? "star" : "star-outline"}
      acento={esFavorito}
      etiqueta={t(esFavorito ? "favoritos.quitar" : "favoritos.marcar")}
      disabled={!conectado || !conocido || alternar.isPending}
      onPress={() => alternar.mutate(!esFavorito)}
      testID="estrella-favorito"
    />
  );
}
