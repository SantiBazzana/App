## Why

C-15 dejó lista la capa offline (sesión en SQLite, outbox y sincronizador), pero la app todavía no tiene dónde entrenar: los botones "Empezar" están deshabilitados. La sesión en vivo es el corazón del producto (US-030, US-031) y la métrica clave es registrar una serie en menos de 3 segundos con una mano, sin conexión y sin perder series.

## What Changes

- **Pantalla de sesión en vivo** (pantalla completa, fuera de las pestañas):
  - encabezado con cronómetro de la sesión, botón de descanso y "Terminar";
  - una tarjeta por ejercicio con la tabla Serie · Anterior · valores · check, y las columnas según el tipo de ejercicio (RN-EJ-03);
  - valores precargados con lo de la última vez o, si no hay, con el objetivo de la rutina (RN-EN-02, RN-EN-03), así que marcar una serie es un toque;
  - pesos en la unidad del socio, guardados siempre en kg (RN-EN-09);
  - superseries marcadas como en el editor de rutinas.
- **Edición durante la sesión**:
  - serie: tipo (calentamiento, normal, al fallo, drop set), RPE o RIR excluyentes, quitar (RN-EN-05, RN-EN-06);
  - ejercicio: agregar serie, nota, descanso, reemplazar, reordenar y quitar;
  - agregar ejercicios desde la biblioteca, también sin conexión con los guardados en el teléfono.
- **Temporizador de descanso** (RN-EN-04): arranca al marcar una serie si el ejercicio tiene descanso (de la rutina o puesto en la sesión), y el botón de descanso deja elegir una duración rápida o a medida; cuenta regresiva visible, ±15 s y saltar; al terminar, sonido y vibración con una notificación local programada, para que suene aunque la app esté en segundo plano o cerrada.
- **Empezar, retomar y descartar**:
  - "Empezar entrenamiento vacío" (Inicio y Entrenamiento) y "Empezar rutina" (detalle de la rutina, también sin conexión desde la caché de C-15);
  - con una sesión en curso, una barra fija sobre las pestañas para volver a ella; empezar otra ofrece retomar la actual o descartarla (RN-EN-11);
  - "Descartar entreno" con confirmación (RN-EN-08).
- **Terminar**: pide confirmación (avisando cuántas series quedan sin marcar, que se guardan como no hechas) y guarda el entrenamiento como pendiente de sincronizar con el título por defecto. El resumen, el título, la foto y la visibilidad llegan en C-17.
- **Capa offline**: una operación nueva, `reemplazarEjercicio`, que cambia el ejercicio sin perder la posición; el resto ya existe en C-15.
- **Dependencias nuevas**: `expo-notifications` (descanso en segundo plano) y `expo-haptics` (vibración). La pantalla no se mantiene encendida durante la sesión: se bloquea según cada teléfono (D15 del diseño).
- **Verificación manual heredada de C-15** (tarea 9.2): modo avión real, cierre forzado y vuelta de la red, ahora con las pantallas reales.

## Capabilities

### New Capabilities
- `sesion-en-vivo`: la pantalla de la sesión, sus tablas por tipo de ejercicio, la edición de series y ejercicios, el temporizador de descanso y los caminos para empezar, retomar, descartar y terminar.

### Modified Capabilities
- `rutinas-en-la-app`: "Empezar rutina" deja de estar deshabilitado y funciona también sin conexión con la rutina guardada en el teléfono.

## Impact

- **App móvil**: nueva ruta `src/app/sesion/` y componentes de sesión; cambios en `(tabs)/_layout.tsx` (barra de sesión en curso), `(tabs)/inicio.tsx`, `(tabs)/entrenamiento.tsx` y `rutinas/[id]/index.tsx`; selector de ejercicios reutilizando `PantallaBiblioteca`; textos nuevos en `i18n/es-AR.ts`.
- **Capa offline**: `src/offline/sesion-local.ts` (`reemplazarEjercicio`) y hooks en `src/estado/offline.tsx`.
- **Base de datos y servidor**: sin cambios (usa `sync_entrenamiento` y `ultimas_series_por_ejercicio`).
- **Dependencias**: `expo-notifications`, `expo-haptics` (se instalan con `npx expo install`, respetando `minimumReleaseAge`).
- **Governance**: MEDIO. Visual: requiere mockups aprobados antes de `apply` (política `system-and-mockups`, design system rev. 1).
