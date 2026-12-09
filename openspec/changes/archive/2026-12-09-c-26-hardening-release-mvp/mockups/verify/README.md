# Regresión visual de F1 (C-26, tarea 8.1)

Fecha: 2026-12-09. Build: web exportada de la app (`pnpm --filter @app/e2e preparar`) contra la base local recién reseteada, Chrome, 390 × 844 y 1440 × 900. Cliente: `desarrollo-norte`, tema oscuro.

Cada pantalla ya pasó su verificación visual contra su mockup al archivarse su change. Esta pasada busca regresiones introducidas después (C-19 a C-26).

## Capturas

| Change | Pantalla | Archivos |
|---|---|---|
| C-04 / C-05 | Bienvenida | `c04-c05-bienvenida-{390,1440}.png` |
| C-05 | Ingresar | `c05-ingresar-{390,1440}.png` |
| C-07 | Código de invitación | `c07-codigo-{390,1440}.png` |
| C-04 | Inicio | `c04-inicio-{390,1440}.png` |
| C-11 | Biblioteca de ejercicios | `c11-ejercicios-{390,1440}.png` |
| C-13 | Entrenamiento y rutinas | `c13-entrenamiento-rutinas-{390,1440}.png` |
| C-16 | Sesión en vivo con una serie marcada | `c16-sesion-{390,1440}.png` |
| C-17 | Resumen del entrenamiento | `c17-resumen-{390,1440}.png` |
| C-18 | Progreso | `c18-progreso-{390,1440}.png` |
| C-06 | Privacidad | `c06-privacidad-{390,1440}.png` |
| C-19 | Exportar historial | `c19-exportar-historial-{390,1440}.png` |

Inspeccionadas a mano: bienvenida, inicio, sesión, resumen y progreso a 390; privacidad a 1440. Las demás quedan guardadas, sin revisión detallada.

## Diferencias

| Prioridad | Pantalla | Tamaño | Esperado | Observado |
|---|---|---|---|---|
| Menor | Todas | 1440 | La app es de teléfono; en escritorio, una columna centrada | El contenido ocupa todo el ancho. La web es solo para desarrollo y demos (C-15, D2), no se publica |

Sin bloqueantes ni diferencias mayores. Sin errores de consola en el recorrido (solo avisos de `expo-notifications`, que no funciona en la web).

## Lo que no cubre

- Tema claro y cadena Sur (solo `desarrollo-norte` oscuro).
- La app nativa (iOS/Android): esta pasada es sobre la web. La app nativa se prueba con el build `preview` en C-49.
- Pantallas de nutrición (Fase 2: C-22, C-23, C-24, C-53).
