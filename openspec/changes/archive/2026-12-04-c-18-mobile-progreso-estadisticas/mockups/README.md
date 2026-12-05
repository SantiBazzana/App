# Mockups · C-18 Progreso y estadísticas

- Design system revision: 1
- Approval: approved (2026-12-04, by user)
- Fuente: `design.md` (D1–D10) y las specs `progreso-y-estadisticas`, `metricas-de-entrenamiento`, `entrenamientos-y-sincronizacion` y `ejercicios-en-la-app` de este change. Decisiones del usuario del 2026-12-04: D1-A, D5-A, D6-A y D7-A. Las pantallas marcadas "Alternativa" están para comparar.

## Pantallas (`index.html`)

| # | Pantalla | Estado |
|---|---|---|
| 1 | Inicio | "Esta semana" con datos reales y "Ver progreso" |
| 2 | Progreso | Totales, racha y gráfico semanal (Volumen, 3 meses) |
| 3 | Calendario | Noviembre, días entrenados, día con dos entrenos seleccionado y su lista |
| 4 | Mapa muscular | Cuerpo de frente y de espalda por escalones, y la lista accesible |
| 5 | Más abajo | Resto de la lista (cardio solo en la lista) y "Tus ejercicios" |
| 6 | Ficha con historial | Mejor peso, mejor serie, 1RM y evolución del 1RM por sesión |
| 7 | Ficha, más abajo | Récords con fecha y últimas sesiones con la mejor serie resaltada |
| 8 | Ejercicio de duración | Plancha: sin peso ni 1RM |
| 9 | Sin conexión | Aviso y datos del teléfono (racha 9 en lugar de 10) |
| 10 | Sin entrenamientos | Estado vacío con "Empezar entrenamiento" |
| 11 | Error y carga | Aviso con "Reintentar" y esqueleto |
| 12 | Alternativa D1-B | Quinta pestaña "Progreso" |
| 13 | Alternativa D7-B | Solo barras, sin el cuerpo |

Controles: **tema**, **app de** (Cadena Norte o Cadena Sur) y **tamaño de texto**. Por URL: `?theme=light&gym=sur&scale=1.15`.

## Cómo verlo

Servir la raíz del repo por HTTP (por ejemplo `npx http-server -p 8765 -c-1 .`) y abrir `/openspec/changes/c-18-mobile-progreso-estadisticas/mockups/index.html`. Abierto directamente en un navegador también funciona.

Capturas en `previews/`:
- `desktop-1440-oscuro-norte.png` y `desktop-1440-claro-sur.png` (página completa a 1440 × 900);
- `mobile-390-viewport.png` y `mobile-390-oscuro-norte.png` (390 × 844).

Las capturas de 390 se tomaron con la versión anterior en caché: ahí "9.850 kg" de Inicio se corta en dos líneas. El HTML ya lo evita (`white-space: nowrap`); en la app hay que cuidar lo mismo con números largos o en libras.

## Placeholders (TBD)

- La figura del cuerpo es un dibujo estilizado provisorio, aislado en un componente para reemplazarlo.
- Los umbrales de color del mapa (0, 1–3, 3–6, 6–10, +10 series) se ajustan con datos reales (design, Open Questions).
- Las fotos de los ejercicios son marcadores (PA-04).
- Nombres, entrenamientos y valores son ficticios.
