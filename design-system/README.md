# Design system

- Mode: system-and-mockups
- Revision: 1
- Approval: approved (2026-11-24, by user) — con nombre, logo y acento por defecto provisorios (TBD)
- Nota C-56 (2026-12-21): la barra inferior pasó de 4 a 5 pestañas (Social entre Nutrición y Perfil) y «Entrenamiento» se muestra como «Entrenar». No cambia ningún token: la revisión sigue en 1.
- Decisión de política: elegida por el usuario el 2026-11-24 (fase visual-design de active-orchestrator).

## Fuentes
- `prompt_app_gimnasios.md`, sección "Diseño de la interfaz": modo oscuro por defecto, 4 pestañas, botones grandes, teclado numérico, acento por gimnasio, accesibilidad.
- `knowledge-base/` (roles, flujos, reglas RN-TE-03, RN-IA-07, RN-PV-06, RN-GI-04).
- Proyecto nuevo: no había UI ni marca previa que auditar.

## Archivos
| Archivo | Qué es |
|---|---|
| `tokens.css` | Variables de color, tipografía, espaciado, radios, sombras, foco, movimiento; tema claro y reduced-motion |
| `brand.md` | Nombre, tono, reglas de marca blanca, logo, imágenes |
| `brand.js` | `BRAND_NAME` + marcas de ejemplo de gimnasios para las previews |
| `components.html` | Referencia de componentes y estados (abrir en el navegador) |
| `assets/logo.svg` | Logo provisorio |
| `previews/` | Capturas 390×844 y 1440×900 |

## Decisiones abiertas (TBD)
- Nombre de la plataforma (PA-17).
- Logo definitivo.
- Acento por defecto de la plataforma (hoy, verde lima `#b8f23a`, provisorio).
- Estilo de las imágenes de ejercicios (PA-04).

## Cómo reemplazar lo provisorio
1. **Nombre**: editá `BRAND_NAME` en `brand.js`. Todo elemento con `data-brand-name` se actualiza.
2. **Logo**: reemplazá `assets/logo.svg` manteniendo la ruta y un viewBox horizontal (~10:3). Usá `currentColor` para que funcione en ambos temas.
3. **Acento por defecto**: cambiá los 5 tokens `--brand-*` en `tokens.css` (y la entrada `plataforma` de `brand.js`). Verificá contraste: `--brand-on-accent` sobre `--brand-accent` ≥ 4.5:1, y `--brand-accent-text` sobre `--color-surface` ≥ 4.5:1 en los dos temas.
4. Al cambiar un token o asset compartido: subí `Revision`, volvé `Approval` a `pending`, regenerá las previews y revisá los mockups afectados.

## Cómo abrir la referencia
Abrí `design-system/components.html` en el navegador. Arriba a la derecha podés cambiar tema, marca del gimnasio y tamaño de texto. También acepta `?theme=light&gym=norte` en la URL.
