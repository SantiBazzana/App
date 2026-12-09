# Proposal

## Why

US-044 y RN-PR-05 piden que el socio pueda llevarse su historial de entrenamiento en CSV, con una fila por serie, para analizarlo en una planilla o pasarlo a otra herramienta. Es lo único que falta, junto con C-10 (ya hecho), para habilitar C-26 y cerrar la Fase 1 (GATE 12).

Decisiones del usuario (2026-12-08):
1. **Series:** entran todas las completadas, incluidas las de calentamiento; la columna "Tipo de serie" las distingue. Las borradas o sin completar no entran.
2. **Unidades:** el peso respeta la preferencia del socio. Si usa libras, la columna dice "Peso (lb)" y lleva el valor convertido. La distancia va en metros y la duración en segundos.
3. **Formato:** separador `;`, coma decimal y UTF-8 con BOM, para que Excel en Argentina lo abra directo con columnas y acentos bien.
4. **Sin conexión:** hace falta conexión, igual que "Exportar mis datos". Si hay entrenamientos sin sincronizar, se avisa y se incluyen desde el teléfono.

## What Changes

- **Lectura del servidor:** una función nueva, `series_para_exportar(p_gimnasio)`, devuelve todas las series completadas y no borradas de los entrenamientos terminados del socio en esa cadena, con el nombre y el tipo del ejercicio.
- **Lo del teléfono:** los entrenamientos terminados que todavía no se sincronizaron se leen de SQLite y se combinan con los del servidor sin duplicar, con el mismo criterio que Progreso (C-18). Lo borrado en el teléfono no entra.
- **CSV en `@app/shared`:** una función pura arma el archivo: encabezados, `;`, coma decimal, comillas cuando hacen falta, BOM, fecha y hora locales y conversión a libras con las funciones de unidades que ya existen. Los encabezados y las etiquetas salen del módulo de i18n de la app (regla dura 10).
- **Compartir:** el archivo se escribe en el caché del teléfono y se abre la hoja de compartir del sistema. Para eso se agrega `expo-sharing`, el módulo oficial de Expo.
- **Pantalla:** una fila "Exportar mi historial" en Perfil lleva a una pantalla corta. Muestra cuántos entrenamientos y series se van a exportar y en qué unidad, más los avisos de entrenamientos sin sincronizar, de sin conexión y de que todavía no hay entrenamientos.
- **Tests:** pgTAP de la función; Vitest del armado del CSV (filas = series, acentos, BOM, escapes, libras); tests de la combinación con lo local y de la pantalla con RNTL.

## Capabilities

### New Capabilities
- `exportacion-del-historial`: exportar el historial de entrenamiento propio en CSV, con una fila por serie.

### Modified Capabilities
<!-- Ninguna. -->

## Impact

- **Base:** una migración con `series_para_exportar` (solo lectura, para `authenticated`) y su test pgTAP. Tipos regenerados. Sin tablas nuevas.
- **`packages/shared`:** armado del CSV.
- **App móvil:**
  - pantalla `exportar-historial`, fila en Perfil, lectura local y textos en `es-AR`;
  - dependencia nueva `expo-sharing`.
- **UI:** sí. Lleva mockup aprobado antes de la implementación (política `system-and-mockups`).
- **Fuera de alcance:** filtros por fecha o por ejercicio, otros formatos (Excel, PDF), exportar comidas (lo cubre "Exportar mis datos", C-25) y la exportación desde el panel web.
