# web — Panel del gimnasio (Next.js)

Panel web para administradores, entrenadores y superadmin, más la vista pública del enlace compartido.

Desde la raíz del repo:

- `pnpm --filter web dev`: servidor de desarrollo en http://localhost:3000
- `pnpm --filter web build`: build de producción
- `pnpm --filter web lint` / `typecheck`

Los estilos usan los tokens de `design-system/tokens.css` (regla dura 9) y los textos viven en `src/i18n/es-AR.ts` (regla dura 10).
