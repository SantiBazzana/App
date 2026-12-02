import { router } from "expo-router";
import { useState } from "react";
import { PantallaBiblioteca } from "@/componentes/Biblioteca";
import { useBorradorRutina } from "@/estado/rutinas";
import type { Ejercicio } from "@/lib/ejercicios";
import { volver } from "@/componentes/Ejercicios";

// "Agregar ejercicios" del editor (C-13 D2): la biblioteca en modo selección; agrega en el orden en que se eligieron.
export default function ElegirEjercicios() {
  const b = useBorradorRutina();
  const [elegidos, setElegidos] = useState<Ejercicio[]>([]);
  return (
    <PantallaBiblioteca
      seleccion={{
        elegidos,
        alternar: (e) => setElegidos((xs) => (xs.some((x) => x.id === e.id) ? xs.filter((x) => x.id !== e.id) : [...xs, e])),
        onCancelar: () => volver("/rutinas/nueva"),
        onAgregar: () => {
          b.agregar(elegidos);
          if (router.canGoBack()) router.back();
        },
      }}
    />
  );
}
