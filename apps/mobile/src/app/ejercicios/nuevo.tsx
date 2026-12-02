import { useLocalSearchParams } from "expo-router";
import { FormularioEjercicio } from "@/componentes/FormularioEjercicio";

/** Crear un ejercicio personal; desde "sin resultados" llega con el nombre ya escrito. */
export default function NuevoEjercicio() {
  const { nombre } = useLocalSearchParams<{ nombre?: string }>();
  return <FormularioEjercicio nombreInicial={nombre} />;
}
