import { NOMBRE_PAQUETE } from "@app/shared";
import { textos } from "@/i18n/es-AR";

export default function Inicio() {
  return (
    <main className="inicio" data-shared={NOMBRE_PAQUETE}>
      <h1>{textos.inicio.titulo}</h1>
      <p>{textos.inicio.subtitulo}</p>
    </main>
  );
}
