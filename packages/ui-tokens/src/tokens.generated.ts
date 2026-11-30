// ARCHIVO GENERADO por scripts/generar-tokens.ts desde design-system/tokens.css. NO EDITAR.
// Regenerar con: pnpm --filter @app/ui-tokens generar

export interface Tokens {
  brandAccent: string;
  brandAccentHover: string;
  brandOnAccent: string;
  brandAccentText: string;
  brandAccentSoft: string;
  colorBg: string;
  colorSurface: string;
  colorSurface2: string;
  colorSurface3: string;
  colorBorder: string;
  colorBorderStrong: string;
  colorText: string;
  colorTextMuted: string;
  colorTextSubtle: string;
  colorOverlay: string;
  colorSuccess: string;
  colorSuccessSoft: string;
  colorWarning: string;
  colorWarningSoft: string;
  colorDanger: string;
  colorDangerSoft: string;
  colorInfo: string;
  colorInfoSoft: string;
  macroProtein: string;
  macroCarbs: string;
  macroFat: string;
  macroKcal: string;
  setWarmup: string;
  setNormal: string;
  setFailure: string;
  setDrop: string;
  setDoneBg: string;
  fontSans: string;
  fontMono: string;
  textScale: number;
  textXs: number;
  textSm: number;
  textMd: number;
  textLg: number;
  textXl: number;
  text2xl: number;
  text3xl: number;
  textDisplay: number;
  weightRegular: number;
  weightMedium: number;
  weightSemibold: number;
  weightBold: number;
  leadingTight: number;
  leadingNormal: number;
  space1: number;
  space2: number;
  space3: number;
  space4: number;
  space5: number;
  space6: number;
  space8: number;
  space10: number;
  space12: number;
  touchMin: number;
  touchPrimary: number;
  touchCheck: number;
  radiusSm: number;
  radiusMd: number;
  radiusLg: number;
  radiusXl: number;
  radiusFull: number;
  shadowSm: string;
  shadowMd: string;
  shadowLg: string;
  focusRing: string;
  easeOut: string;
  easeInOut: string;
  durationFast: number;
  durationBase: number;
  durationSlow: number;
  tabbarHeight: number;
  contentMax: number;
}

/** Tema oscuro (por defecto). */
export const tokensOscuro: Tokens = {
  brandAccent: "#b8f23a",
  brandAccentHover: "#c9f765",
  brandOnAccent: "#0f1405",
  brandAccentText: "#b8f23a",
  brandAccentSoft: "rgba(184, 242, 58, 0.14)",
  colorBg: "#0e0f11",
  colorSurface: "#17191c",
  colorSurface2: "#202328",
  colorSurface3: "#2a2e34",
  colorBorder: "#2f333a",
  colorBorderStrong: "#454b54",
  colorText: "#f2f3f5",
  colorTextMuted: "#a3a9b3",
  colorTextSubtle: "#767d88",
  colorOverlay: "rgba(0, 0, 0, 0.6)",
  colorSuccess: "#3ccf7e",
  colorSuccessSoft: "rgba(60, 207, 126, 0.14)",
  colorWarning: "#f5b83d",
  colorWarningSoft: "rgba(245, 184, 61, 0.14)",
  colorDanger: "#ff5c5c",
  colorDangerSoft: "rgba(255, 92, 92, 0.14)",
  colorInfo: "#5b9cff",
  colorInfoSoft: "rgba(91, 156, 255, 0.14)",
  macroProtein: "#5b9cff",
  macroCarbs: "#f5b83d",
  macroFat: "#f0697a",
  macroKcal: "#b8f23a",
  setWarmup: "#f5b83d",
  setNormal: "#a3a9b3",
  setFailure: "#ff5c5c",
  setDrop: "#b28cff",
  setDoneBg: "rgba(60, 207, 126, 0.12)",
  fontSans: "system-ui, -apple-system, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif",
  fontMono: "ui-monospace, \"SF Mono\", \"Cascadia Mono\", Consolas, monospace",
  textScale: 1,
  textXs: 12,
  textSm: 14,
  textMd: 16,
  textLg: 18,
  textXl: 22,
  text2xl: 28,
  text3xl: 36,
  textDisplay: 48,
  weightRegular: 400,
  weightMedium: 500,
  weightSemibold: 600,
  weightBold: 700,
  leadingTight: 1.15,
  leadingNormal: 1.45,
  space1: 4,
  space2: 8,
  space3: 12,
  space4: 16,
  space5: 20,
  space6: 24,
  space8: 32,
  space10: 40,
  space12: 48,
  touchMin: 48,
  touchPrimary: 56,
  touchCheck: 44,
  radiusSm: 6,
  radiusMd: 10,
  radiusLg: 14,
  radiusXl: 20,
  radiusFull: 999,
  shadowSm: "0 1px 2px rgba(0, 0, 0, 0.4)",
  shadowMd: "0 4px 12px rgba(0, 0, 0, 0.45)",
  shadowLg: "0 12px 32px rgba(0, 0, 0, 0.55)",
  focusRing: "0 0 0 3px #0e0f11, 0 0 0 5px #b8f23a",
  easeOut: "cubic-bezier(0.22, 1, 0.36, 1)",
  easeInOut: "cubic-bezier(0.65, 0, 0.35, 1)",
  durationFast: 120,
  durationBase: 200,
  durationSlow: 320,
  tabbarHeight: 64,
  contentMax: 1200,
};

/** Tema claro: hereda del oscuro lo que no redefine. */
export const tokensClaro: Tokens = {
  brandAccent: "#b8f23a",
  brandAccentHover: "#c9f765",
  brandOnAccent: "#0f1405",
  brandAccentText: "#4d7c0f",
  brandAccentSoft: "rgba(132, 190, 20, 0.16)",
  colorBg: "#f5f6f8",
  colorSurface: "#ffffff",
  colorSurface2: "#eef0f3",
  colorSurface3: "#e2e5ea",
  colorBorder: "#dde1e6",
  colorBorderStrong: "#bfc5cd",
  colorText: "#111317",
  colorTextMuted: "#545b66",
  colorTextSubtle: "#6d7480",
  colorOverlay: "rgba(15, 17, 20, 0.45)",
  colorSuccess: "#15803d",
  colorSuccessSoft: "rgba(60, 207, 126, 0.14)",
  colorWarning: "#a16207",
  colorWarningSoft: "rgba(245, 184, 61, 0.14)",
  colorDanger: "#c62828",
  colorDangerSoft: "rgba(255, 92, 92, 0.14)",
  colorInfo: "#1d4ed8",
  colorInfoSoft: "rgba(91, 156, 255, 0.14)",
  macroProtein: "#2563eb",
  macroCarbs: "#c27c0e",
  macroFat: "#d6455a",
  macroKcal: "#b8f23a",
  setWarmup: "#a16207",
  setNormal: "#545b66",
  setFailure: "#c62828",
  setDrop: "#7c3aed",
  setDoneBg: "rgba(21, 128, 61, 0.1)",
  fontSans: "system-ui, -apple-system, \"Segoe UI\", Roboto, \"Helvetica Neue\", Arial, sans-serif",
  fontMono: "ui-monospace, \"SF Mono\", \"Cascadia Mono\", Consolas, monospace",
  textScale: 1,
  textXs: 12,
  textSm: 14,
  textMd: 16,
  textLg: 18,
  textXl: 22,
  text2xl: 28,
  text3xl: 36,
  textDisplay: 48,
  weightRegular: 400,
  weightMedium: 500,
  weightSemibold: 600,
  weightBold: 700,
  leadingTight: 1.15,
  leadingNormal: 1.45,
  space1: 4,
  space2: 8,
  space3: 12,
  space4: 16,
  space5: 20,
  space6: 24,
  space8: 32,
  space10: 40,
  space12: 48,
  touchMin: 48,
  touchPrimary: 56,
  touchCheck: 44,
  radiusSm: 6,
  radiusMd: 10,
  radiusLg: 14,
  radiusXl: 20,
  radiusFull: 999,
  shadowSm: "0 1px 2px rgba(16, 24, 40, 0.08)",
  shadowMd: "0 4px 12px rgba(16, 24, 40, 0.1)",
  shadowLg: "0 12px 32px rgba(16, 24, 40, 0.14)",
  focusRing: "0 0 0 3px #f5f6f8, 0 0 0 5px #b8f23a",
  easeOut: "cubic-bezier(0.22, 1, 0.36, 1)",
  easeInOut: "cubic-bezier(0.65, 0, 0.35, 1)",
  durationFast: 120,
  durationBase: 200,
  durationSlow: 320,
  tabbarHeight: 64,
  contentMax: 1200,
};

/** Tokens de tamaño de texto que dependen de la escala elegida por el socio. */
export const CLAVES_TAMANIO_TEXTO = ["textXs", "textSm", "textMd", "textLg", "textXl", "text2xl", "text3xl", "textDisplay"] as const;

/** Tokens que no son de marca pero en el CSS derivan de --brand-accent (siguen al gimnasio). */
export const CLAVES_DERIVADAS_DE_ACENTO = ["macroKcal", "focusRing"] as const;
