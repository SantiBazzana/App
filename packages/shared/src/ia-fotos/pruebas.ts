// Ayudas solo para tests (de shared y de las Edge Functions): no se exportan desde index.ts.

/** JPEG mínimo: SOI, un comentario opcional, SOF0 con alto y ancho, EOI. */
export function jpegDePrueba(ancho: number, alto: number, comentario = ""): Uint8Array {
  const texto = new TextEncoder().encode(comentario);
  const com = comentario ? [0xff, 0xfe, (texto.length + 2) >> 8, (texto.length + 2) & 0xff, ...texto] : [];
  const sof = [0xff, 0xc0, 0x00, 0x11, 0x08, alto >> 8, alto & 0xff, ancho >> 8, ancho & 0xff, 0x03,
    0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01];
  return new Uint8Array([0xff, 0xd8, ...com, ...sof, 0xff, 0xd9]);
}
