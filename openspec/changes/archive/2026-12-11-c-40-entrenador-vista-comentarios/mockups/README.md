# Mockups C-40 · Seguimiento del entrenador y comentarios

- Design system: revisión 1 (`design-system/`). Los tokens se importan desde `tokens.css` y la marca de ejemplo desde `brand.js`. El marco del panel es el de C-35 a C-39 y el de la app es el de C-18.
- Fuente: specs `seguimiento-del-entrenador`, `comentarios-en-la-app`, `entrenamientos-y-sincronizacion` y `socios-del-gimnasio` de este change, y las decisiones aprobadas del 2026-12-11 (`design.md`).
- Datos ficticios. Hoy: viernes 11/12/2026.
- Approval: approved (2026-12-11, by user), incluidas la columna "Comentarios" de la ficha y el "1RM est." por serie del detalle

## Panel (`panel.html`)

Entrenadora: Elena E., sede Centro. El selector de arriba elige la pantalla; también `?p=<n>&tema=dark|light`.

| # | Pantalla |
|---|---|
| 1 | Socios: lista con último entrenamiento visible, ordenada por él, con enlace a la ficha |
| 2 | Ficha · Actividad: aviso de privacidad, 4 números, gráficos de 12 semanas y entrenamientos visibles paginados |
| 3 | Ficha · Progreso: ejercicio, 1RM o mejor peso por sesión y mejores valores visibles |
| 4 | Entrenamiento: ejercicios, superserie, series por tipo, RPE, nota del socio, sin foto; comentarios propios y ajenos y campo para comentar |
| 4b | Editar un comentario propio que pasa de 1000 caracteres |
| 5 | Confirmación de borrar un comentario propio |
| 6 | El socio retiró el consentimiento justo cuando se enviaba el comentario (`SIN_PERMISO`) |
| 7 | Ficha de un socio que comparte pero no tiene entrenamientos visibles |
| 8 | Ficha de un socio que no comparte, de otra sede o inexistente (el mismo mensaje) |
| 9 | Entrenamiento que el socio ocultó o borró |

## App (`app.html`)

Siete teléfonos en una página. Controles: tema, app de (Cadena Norte o Sur) y tamaño de texto; también `?theme=light&gym=sur&scale=1.15`.

| # | Pantalla |
|---|---|
| 1 | Inicio con la tarjeta "Tu entrenador te comentó" (solo con no leídos) |
| 2 | Comentarios de tu entrenador: nuevos y anteriores, con el entrenamiento de cada uno |
| 3 | Todo leído, con un comentario de una entrenadora que ya no está en la cadena |
| 4 | Perfil: entrada "Comentarios de tu entrenador" con la cantidad de no leídos |
| 5 | Sin comentarios, con "Ir a Privacidad" |
| 6 | Sin conexión: lo descargado, sin marcar nada como leído |
| 7 | Error con "Reintentar" y esqueleto de carga |

## Capturas

En `previews/`, a 1440 × 900 (`-desktop`) y 390 × 844 (`-mobile`), de página completa salvo el diálogo 5:
- `panel-<n>-{desktop,mobile}.png` y `panel-4-claro-{desktop,mobile}.png`;
- `app-oscuro-norte-{desktop,mobile}.png`, `app-claro-sur-{desktop,mobile}.png` y `app-mobile-viewport.png` (lo visible a 390 × 844).

Revisadas el 2026-12-11: sin errores de consola ni recursos que fallen, y sin desborde horizontal a 390 px.

## Ver el mockup

Hay que servir el repo por HTTP, porque `file://` bloquea los estilos en algunos navegadores. Por ejemplo, desde la raíz del repo:

```powershell
npx.cmd http-server . -p 4739
```

Después abrir `http://127.0.0.1:4739/openspec/changes/c-40-entrenador-vista-comentarios/mockups/panel.html` o `app.html`.
