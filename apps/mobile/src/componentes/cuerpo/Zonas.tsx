import { LARGO_MAX_NOMBRE_ZONA, MAX_ZONAS_ACTIVAS, nombreZonaNormalizado, TIPOS_ZONA, ZONAS_SUGERIDAS, type TipoZona } from "@app/shared";
import { useState } from "react";
import { View } from "react-native";
import { Aviso, CampoTexto, FilaLista, Lista, SelectorSegmentado } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { ChipOpcion, Hoja } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { archivarZona, crearZona, renombrarZona, restaurarZona, type Zona } from "@/lib/cuerpo";
import { useApariencia } from "@/tema/apariencia";

/** Hoja «Administrar zonas» (C-34, mockups B): agregar con sugerencias, renombrar, archivar y restaurar. */
export function AdministrarZonas({
  visible,
  gimnasioId,
  zonas,
  onCerrar,
  onCambio,
}: {
  visible: boolean;
  gimnasioId: string;
  zonas: readonly Zona[];
  onCerrar: () => void;
  onCambio: () => void;
}) {
  const { tokens } = useApariencia();
  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<TipoZona>("pliegue");
  const [editando, setEditando] = useState<Zona | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const activas = zonas.filter((z) => !z.archivada);
  const archivadas = zonas.filter((z) => z.archivada);
  const usados = new Set(zonas.map((z) => nombreZonaNormalizado(z.nombre)));

  const correr = async (accion: () => Promise<{ ok: boolean; mensaje?: string }>, alTerminar?: () => void) => {
    setError(null);
    setOcupado(true);
    const r = await accion();
    setOcupado(false);
    if (!r.ok) return setError(r.mensaje ?? t("erroresCuerpo.generico"));
    alTerminar?.();
    onCambio();
  };

  const agregar = (texto: string) =>
    correr(
      () => crearZona(gimnasioId, texto.trim(), tipo),
      () => setNombre(""),
    );

  const guardarNombre = () =>
    editando &&
    correr(
      () => renombrarZona(editando.id, nombre.trim()),
      () => {
        setEditando(null);
        setNombre("");
      },
    );

  return (
    <Hoja visible={visible} onCerrar={onCerrar} titulo={t("cuerpo.administrarZonas")} testID="hoja-zonas">
      {error ? <Aviso tono="error" texto={error} testID="error-zonas" /> : null}
      <Texto tamanio="xs" tono="muted">{t("cuerpo.zonasActivas", { n: activas.length, max: MAX_ZONAS_ACTIVAS })}</Texto>
      <Lista>
        {activas.length === 0 ? <FilaLista primera titulo={t("cuerpo.sinZonas")} /> : null}
        {activas.map((z, i) => (
          <FilaLista
            key={z.id}
            primera={i === 0}
            titulo={z.nombre}
            subtitulo={t(`cuerpo.tipos.${z.tipo}`)}
            derecha={
              <View style={{ flexDirection: "row", gap: tokens.space2 }}>
                <Boton etiqueta={t("cuerpo.renombrar")} variante="fantasma" onPress={() => { setEditando(z); setNombre(z.nombre); }} testID={`renombrar-${z.id}`} />
                <Boton etiqueta={t("cuerpo.archivar")} variante="fantasma" disabled={ocupado} onPress={() => void correr(() => archivarZona(z.id))} testID={`archivar-${z.id}`} />
              </View>
            }
          />
        ))}
      </Lista>
      <Texto tamanio="xs" tono="muted">{t("cuerpo.archivarAviso")}</Texto>

      <CampoTexto etiqueta={t("cuerpo.nombreZona")} value={nombre} onChangeText={setNombre} maxLength={LARGO_MAX_NOMBRE_ZONA} testID="campo-zona" />
      {editando ? (
        <View style={{ flexDirection: "row", gap: tokens.space2 }}>
          <Boton etiqueta={t("cuerpo.guardar")} disabled={ocupado || nombre.trim() === ""} onPress={() => void guardarNombre()} testID="guardar-zona" />
          <Boton etiqueta={t("cuerpo.cancelar")} variante="fantasma" onPress={() => { setEditando(null); setNombre(""); }} />
        </View>
      ) : (
        <>
          <SelectorSegmentado
            etiqueta={t("cuerpo.tipoZona")}
            opciones={TIPOS_ZONA.map((v) => ({ valor: v, etiqueta: t(`cuerpo.tipos.${v}`) }))}
            seleccionado={tipo}
            onCambio={setTipo}
          />
          <Boton etiqueta={t("cuerpo.agregarZona")} disabled={ocupado || nombre.trim() === ""} onPress={() => void agregar(nombre)} testID="agregar-zona" />
          <Texto tamanio="sm" peso="semibold" tono="muted">{t("cuerpo.sugeridas")}</Texto>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
            {ZONAS_SUGERIDAS[tipo].filter((s) => !usados.has(nombreZonaNormalizado(s))).map((s) => (
              <ChipOpcion key={s} texto={s} elegido={false} onPress={() => void agregar(s)} />
            ))}
          </View>
        </>
      )}

      {archivadas.length > 0 ? (
        <>
          <Texto tamanio="sm" peso="semibold" tono="muted">{t("cuerpo.archivadas")}</Texto>
          <Lista>
            {archivadas.map((z, i) => (
              <FilaLista
                key={z.id}
                primera={i === 0}
                titulo={z.nombre}
                subtitulo={t(`cuerpo.tipos.${z.tipo}`)}
                derecha={<Boton etiqueta={t("cuerpo.restaurar")} variante="fantasma" disabled={ocupado} onPress={() => void correr(() => restaurarZona(z.id))} testID={`restaurar-${z.id}`} />}
              />
            ))}
          </Lista>
        </>
      ) : null}
    </Hoja>
  );
}
