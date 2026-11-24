# mobile — App del socio (Expo)

App para iOS y Android (y web, para desarrollo) con Expo Router.

Desde la raíz del repo:

- `pnpm --filter mobile dev`: servidor de desarrollo de Expo (escaneá el QR con Expo Go o apretá `w` para web)
- `pnpm --filter mobile build`: export web de verificación (`expo export --platform web`)
- `pnpm --filter mobile lint` / `typecheck`

Los textos viven en `src/i18n/es-AR.ts` (regla dura 10). Los estilos usan los tokens de `@app/ui-tokens` cuando estén disponibles (C-03, regla dura 9).
