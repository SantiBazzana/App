# Mockups · C-16 Sesión en vivo

- Design system revision: 1
- Approval: approved (2026-12-04, by user)
- Fuente: `design.md` (D1–D14 y §UI Mockups) y las specs `sesion-en-vivo` y `rutinas-en-la-app` de este change. Decisiones del usuario del 2026-12-04: D2 A, D3 A, D4 C, D5 B.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Inicio | "Empezar entrenamiento" habilitado |
| 2 | Detalle de rutina | "Empezar rutina" habilitado |
| 3 | Rutina sin conexión | Detalle guardado, con aviso; se puede empezar |
| 4 | Rutina nunca abierta | "Necesitás conexión" |
| 5 | Ya hay una en curso | Diálogo: retomar o descartar la que está en curso |
| 6 | Sesión con rutina | Valores precargados, Anterior por posición, series C y F, una marcada, descanso corriendo con −15 s, +15 s y Saltar |
| 7 | Columnas por tipo | Asistida (−kg), lastre (+kg), plancha (tiempo) en superserie, cinta (km y tiempo); ejercicios "Sin descanso" |
| 8 | Escribir un valor | Peso en lb, teclado numérico, línea de error que conserva el valor anterior |
| 9 | Hoja de serie | Tipo, RPE o RIR (excluyentes), quitar serie |
| 10 | Hoja de ejercicio | Nota, descanso, reemplazar, reordenar, quitar |
| 11 | Descanso del ejercicio | "Sin descanso", tiempos rápidos y a medida |
| 12 | Botón de descanso | Elegir el tiempo: 0:30 a 5:00 o a medida (0:05 a 15:00), "Empezar 1:45" |
| 13 | Reordenar | Arrastre manteniendo presionado |
| 14 | Agregar sin conexión | Ejercicios guardados en el teléfono, con aviso |
| 15 | Terminar | Confirmación que cuenta las 2 series sin marcar |
| 16 | Terminar sin nada marcado | No se puede terminar: seguir o descartar |
| 17 | Descartar | Confirmación |
| 18 | Entrenamiento guardado | Aviso "Se va a sincronizar cuando haya conexión" |
| 19 | Sesión en curso | Barra sobre las pestañas (Nutrición) con cronómetro y descanso |
| 20 | Pantalla bloqueada | Notificación "Terminó el descanso" |
| 21 | Notificaciones desactivadas | Aviso de una sola vez |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Placeholders (TBD)

- Los ejercicios no tienen imagen mientras siga abierta PA-04: se ve el marcador con una inicial.
- Gimnasios, rutinas, ejercicios y valores son ficticios.
- La notificación de la pantalla 20 es ilustrativa: el aspecto real lo pone el sistema operativo.

## Cómo verlo

Desde la raíz del repo, serví la carpeta (por ejemplo `npx http-server -p 4180 .`) y abrí `openspec/changes/c-16-mobile-sesion-en-vivo/mockups/index.html`. Abierto como archivo, el navegador puede no cargar `design-system/tokens.css`.

## Capturas

En `previews/`, sin scroll horizontal:
- escritorio 1440 × 900 oscuro (Cadena Norte), página completa y primera vista;
- escritorio 1440 claro (Cadena Sur);
- móvil 390 × 844 oscuro (Cadena Norte), página completa y una vista (pantalla 6);
- móvil 390 claro (Cadena Sur).
