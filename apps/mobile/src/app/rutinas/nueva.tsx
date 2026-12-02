import { useEffect, useRef } from "react";
import { EditorRutina } from "@/componentes/EditorRutina";
import { BORRADOR_VACIO, useBorradorRutina } from "@/estado/rutinas";
import { t } from "@/i18n/t";

// Nueva rutina (C-13 D4): el editor con un borrador vacío.
export default function NuevaRutina() {
  const { iniciar } = useBorradorRutina();
  const iniciado = useRef(false);
  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    iniciar(BORRADOR_VACIO);
  }, [iniciar]);
  return <EditorRutina titulo={t("editorRutina.tituloNueva")} respaldo="/entrenamiento" />;
}
