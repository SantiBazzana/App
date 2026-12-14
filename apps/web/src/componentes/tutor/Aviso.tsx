/** Título y texto de un resultado de la página del tutor (mockups 9 y 10). */
export function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div role="status" className="tutor-formulario">
      <h1>{titulo}</h1>
      <p className="texto-tenue">{texto}</p>
    </div>
  );
}
