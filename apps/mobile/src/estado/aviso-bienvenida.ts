/**
 * C-25 (D7): el aviso "Tu cuenta se borró" sobrevive al cierre de sesión, que desmonta las pantallas
 * con sesión, y la bienvenida lo muestra una sola vez.
 */
let aviso: { gimnasio: string } | null = null;

export function avisarCuentaBorrada(gimnasio: string): void {
  aviso = { gimnasio };
}

export function tomarAvisoCuentaBorrada(): { gimnasio: string } | null {
  const actual = aviso;
  aviso = null;
  return actual;
}
