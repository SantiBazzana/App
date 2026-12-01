# Mockups · C-04 Estructura de la app del socio

- Design system revision: 1
- Approval: approved (2026-12-01, by user)
- Fuente: `design.md` §UI Mockups (brief), specs `navegacion-app-movil`, `apariencia-y-preferencias` y `cadena-activa`.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Bienvenida | Sin sesión (el login real llega en C-05) |
| 2 | Inicio | Vacío: sin entrenamientos esta semana |
| 3 | Entrenamiento | Sin rutinas: entreno vacío, crear rutina, explorar plantillas |
| 4 | Nutrición | Sin objetivos: configurar objetivos + aviso legal |
| 5 | Perfil | Gimnasio activo, sedes habituales, preferencias (kg/lb, tema, tamaño de texto), cuenta |
| 6 | Cambiar de gimnasio | Hoja para una persona en 2 cadenas |

Controles de la página: **tema** (oscuro/claro), **cadena activa** (naranja, celeste o la plataforma) y **tamaño de texto**. También se pueden pasar por URL: `?theme=light&gym=sur&scale=1.15`.

## Placeholders (TBD)

- Nombre y logo de la plataforma: provisorios (PA-17), desde `design-system/brand.js` y `assets/logo.svg`.
- "Cadena Norte" y "Cadena Sur" y sus colores son ficticios (como el seed).
- Los íconos son de línea genéricos; la familia definitiva sale del design system (Lucide sugerido).

## Cómo verlo

Desde la raíz del repo, serví la carpeta y abrí `openspec/changes/c-04-mobile-shell-theming-i18n/mockups/index.html`. Necesita un servidor porque importa `design-system/tokens.css` con una ruta relativa.

## Capturas

`previews/` (390 × 844 y 1440 × 900).
