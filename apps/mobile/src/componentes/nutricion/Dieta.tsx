import { comidaCargable, comidaQueSigue, diaDeSemana, totalesDelDia, type ItemDeDieta, type MiDieta, type MiNutricionista } from "@app/shared";
import { router } from "expo-router";
import { View } from "react-native";
import { FilaLista, Lista, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BotonCargar, type CargaDeDietaEnPantalla } from "@/componentes/nutricion/CargarDieta";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { formatoKcal } from "@/lib/diario";
import { hoyIso } from "@/lib/fecha";
import { nombreDe } from "@/lib/nutricionista";
import { useApariencia } from "@/tema/apariencia";

/** Piezas de la dieta del nutricionista (C-55, mockups A1, A4 y A5). */

const cantidadDe = (i: ItemDeDieta): string => {
  if (!i.alimentoId && i.cantidadTexto) return i.cantidadTexto;
  if (i.porcionNombre && i.cantidadPorciones !== null) return `${i.cantidadPorciones} × ${i.porcionNombre}`;
  return i.gramos !== null ? `${i.gramos} g` : "";
};

export const kcalDe = (items: readonly ItemDeDieta[]) =>
  totalesDelDia(items.map((i) => ({ momento: i.momento, kcal: i.kcal ?? 0, proteinasG: i.proteinasG ?? 0, carbohidratosG: i.carbohidratosG ?? 0, grasasG: i.grasasG ?? 0 }))).total;

export function ItemsDeDieta({ items }: { items: readonly ItemDeDieta[] }) {
  // El aviso de «no se carga» solo tiene sentido si la comida ofrece cargar.
  const hayBoton = comidaCargable(items);
  return (
    <>
      {items.map((i, n) => (
        <View key={`${i.nombre}-${n}`}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <Texto tamanio="sm" style={{ flexShrink: 1 }}>{i.nombre}</Texto>
            <Texto tamanio="sm" tono="muted">{cantidadDe(i)}</Texto>
          </View>
          {i.nota ? <Texto tamanio="xs" tono="muted">{i.nota}</Texto> : null}
          {hayBoton && !i.alimentoId ? <Texto tamanio="xs" tono="muted">{t("dieta.noSeCarga")}</Texto> : null}
        </View>
      ))}
    </>
  );
}

/** Lo de hoy: la comida que sigue según la hora. */
function TarjetaDeHoy({ dieta, carga }: { dieta: NonNullable<MiDieta["dieta"]>; carga: CargaDeDietaEnPantalla }) {
  const { tokens } = useApariencia();
  const delDia = dieta.items.filter((i) => i.dia === diaDeSemana(hoyIso()));
  const momento = comidaQueSigue(delDia, new Date().getHours());
  const items = delDia.filter((i) => i.momento === momento);
  return (
    <Tarjeta style={{ gap: tokens.space3 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: tokens.space3 }}>
        <Texto peso="bold">{t("dieta.deHoy")}</Texto>
        {momento ? <Texto tamanio="xs" peso="semibold" tono="acento">{t(`dieta.momentos.${momento}`)}</Texto> : null}
      </View>
      {momento ? (
        <>
          <ItemsDeDieta items={items} />
          <Texto tamanio="sm" tono="muted">{t("dieta.kcal", { kcal: formatoKcal(kcalDe(items).kcal) })}</Texto>
          <BotonCargar carga={carga} dia={diaDeSemana(hoyIso())} momento={momento} items={items} primario />
        </>
      ) : (
        <Texto tamanio="sm" tono="muted">{t("dieta.diaVacio")}</Texto>
      )}
      <Boton etiqueta={t("dieta.verTodo")} variante="secundario" onPress={() => router.push("/nutricion/mi-dieta")} testID="ver-mi-dieta" />
    </Tarjeta>
  );
}

/** Lo que Nutrición suma por tener nutricionistas en la cadena: invitación, dieta de hoy y acceso. */
export function NutricionistaEnNutricion(props: { nutricionista: MiNutricionista | null; dieta: MiDieta | null; carga: CargaDeDietaEnPantalla }) {
  const { nutricionista, dieta, carga } = props;
  const { tokens } = useApariencia();
  const vinculo = nutricionista?.vinculo ?? null;
  const atiende = !!vinculo?.atiende;
  return (
    <>
      {dieta?.dieta ? <TarjetaDeHoy dieta={dieta.dieta} carga={carga} /> : null}
      {atiende && vinculo ? (
        <Lista>
          <FilaLista primera titulo={t("nutricionista.fila")} valor={nombreDe(vinculo)} onPress={() => router.push("/nutricion/nutricionista")} testID="mi-nutricionista" />
        </Lista>
      ) : nutricionista && nutricionista.disponibles > 0 ? (
        <Tarjeta style={{ gap: tokens.space3 }} testID="elegi-nutricionista">
          <Texto peso="bold">{t("nutricionista.elegiTitulo")}</Texto>
          <Texto tamanio="sm" tono="muted">{t("nutricionista.elegiTexto", { n: nutricionista.disponibles })}</Texto>
          <Boton etiqueta={t("nutricionista.ver")} variante="secundario" onPress={() => router.push("/nutricion/nutricionista")} />
        </Tarjeta>
      ) : null}
    </>
  );
}
