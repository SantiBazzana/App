import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { PantallaBiblioteca } from "@/componentes/Biblioteca";
import { volver } from "@/componentes/Ejercicios";
import { useAccionesOffline, useCatalogoSinConexion, useSesionEnCurso } from "@/estado/offline";
import { t } from "@/i18n/t";
import type { TipoEjercicio } from "@app/shared";

interface Elegido {
  id: string;
  tipo: TipoEjercicio;
}

/**
 * Agregar ejercicios a la sesión o reemplazar uno (C-16, D9): la biblioteca en modo selección, varios
 * para agregar y uno para reemplazar. Sin conexión ofrece los ejercicios guardados en el teléfono.
 */
export default function ElegirEjerciciosSesion() {
  const { reemplazar } = useLocalSearchParams<{ reemplazar?: string }>();
  const sesion = useSesionEnCurso();
  const catalogo = useCatalogoSinConexion();
  const acciones = useAccionesOffline();
  const [elegidos, setElegidos] = useState<Elegido[]>([]);
  const [guardando, setGuardando] = useState(false);

  const alternar = (e: Elegido) =>
    setElegidos((xs) => (xs.some((x) => x.id === e.id) ? xs.filter((x) => x.id !== e.id) : reemplazar ? [e] : [...xs, e]));

  const confirmar = async () => {
    const id = sesion.data?.id;
    if (!acciones || !id || guardando) return;
    setGuardando(true);
    try {
      if (reemplazar) {
        const [nuevo] = elegidos;
        if (nuevo) await acciones.reemplazarEjercicio(reemplazar, { ejercicioId: nuevo.id, tipoEjercicio: nuevo.tipo });
      } else {
        for (const e of elegidos) await acciones.agregarEjercicio(id, { ejercicioId: e.id, tipoEjercicio: e.tipo });
      }
      volver("/sesion");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <PantallaBiblioteca
      seleccion={{
        elegidos,
        alternar: (e) => alternar({ id: e.id, tipo: e.tipo }),
        onCancelar: () => volver("/sesion"),
        onAgregar: () => void confirmar(),
        titulo: t(reemplazar ? "sesion.reemplazarTitulo" : "sesion.agregarTitulo"),
        etiquetaAgregar: reemplazar ? () => t("sesion.reemplazarBoton") : undefined,
        guardados: { ejercicios: catalogo.data?.ejercicios ?? [], alternar: (e) => alternar({ id: e.id, tipo: e.tipo }) },
      }}
    />
  );
}
