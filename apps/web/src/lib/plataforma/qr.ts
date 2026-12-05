import { tokensClaro } from "@app/ui-tokens";
import QRCode from "qrcode";

/**
 * QR de una invitación (design D8). Siempre oscuro sobre claro para que se pueda escanear: los colores
 * son los del tema claro (texto y superficie), no los del tema activo.
 */
const opciones = {
  errorCorrectionLevel: "M",
  margin: 2,
  color: { dark: tokensClaro.colorText, light: tokensClaro.colorSurface },
} as const;

export function qrSvg(texto: string): Promise<string> {
  return QRCode.toString(texto, { ...opciones, type: "svg" });
}

export function qrPng(texto: string): Promise<Buffer> {
  return QRCode.toBuffer(texto, { ...opciones, type: "png", width: 1024 });
}
