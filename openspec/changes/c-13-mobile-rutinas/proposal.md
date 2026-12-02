# Proposal

## Why

C-12 dejó en la base las rutinas, plantillas y asignaciones, pero el socio todavía no las ve. La pestaña Entrenamiento muestra "Todavía no tenés rutinas" con los botones deshabilitados. C-13 suma las pantallas para armar, organizar, explorar y copiar rutinas (US-020, US-021 y la parte F1 de US-022). Es el paso previo a la sesión en vivo (C-16), que arranca desde una rutina.

## What Changes

- **"Mis rutinas" en la pestaña Entrenamiento**:
  - carpetas plegables con sus rutinas y las rutinas sin carpeta;
  - la sección "De tu entrenador" con las rutinas asignadas y el nombre del entrenador (RN-RU-03);
  - botones "Nueva rutina" y "Explorar".
- **Detalle de la rutina**:
  - ejercicios en orden, con objetivos (series, peso en la unidad del socio, repeticiones fijas o en rango, duración, distancia, descanso, notas) y superseries marcadas (RN-RU-02);
  - "Empezar rutina" visible pero deshabilitado hasta C-16.
- **Editor de rutina**:
  - nombre y notas;
  - agregar ejercicios desde la biblioteca de C-11, varios a la vez;
  - editar los objetivos de cada ejercicio según su tipo;
  - reordenar manteniendo presionado, con alternativa accesible;
  - agrupar en superserie o circuito;
  - guardar todo de una vez.
- **Carpetas**: crear, renombrar, ordenar y borrar (las rutinas quedan sin carpeta), y mover una rutina a una carpeta.
- **Acciones sobre una rutina propia**: editar, duplicar, mover a una carpeta y borrar (con confirmación).
- **Explorar**: plantillas generales, del gimnasio y de los entrenadores de la cadena. Se ve el detalle y se copia a "Mis rutinas" (RN-RU-04).
- **Rutina asignada**: solo lectura, con el nombre del entrenador y "Copiar para editarla" (RN-RU-03).
- **Estados**: vacío, cargando, sin conexión con "Reintentar", y cadena suspendida (se lee, no se escribe).
- **Base**:
  - una migración chica con la RPC `guardar_rutina`, que guarda la rutina y su lista de ejercicios en una sola transacción y respeta la RLS;
  - la RPC `rutinas_de_la_app`, que devuelve las rutinas que el socio ve en la cadena, con el nombre del entrenador (la RLS de `perfil` no deja leerlo directo).
- **`packages/shared`**: validación Zod de la rutina y sus objetivos, con los límites de C-12 (D5), y etiquetas en español.

## Capabilities

### New Capabilities
- `rutinas-en-la-app`: cómo el socio ve, arma, organiza, explora, copia y borra rutinas en la app, y qué pasa sin conexión o con la cadena suspendida.

### Modified Capabilities
- `rutinas-y-plantillas`: suma el guardado de la rutina completa en un solo paso y la lista de rutinas de la app con el nombre del entrenador.

## Impact

- **App móvil** (`apps/mobile`):
  - la pestaña Entrenamiento;
  - rutas nuevas `rutinas/` (detalle, nueva, editar, explorar, plantilla y elegir ejercicios);
  - hooks de TanStack Query;
  - i18n y tests de pantalla.
- **Base**: una migración (dos RPC) y tests pgTAP.
- **`packages/shared`**: esquema Zod de la rutina y sus tests.
- **Visual: SÍ**. Política `system-and-mockups`: mockup aprobado antes de `apply`, en `mockups/`.
- **Governance MEDIO**. Las dos RPC tocan permisos de datos, así que entran en la aprobación de este plan, como C-12.
- **No entra**:
  - la sesión en vivo ("Empezar rutina" queda deshabilitado, C-16);
  - el uso sin conexión de las rutinas (C-15);
  - asignar desde el panel (C-39).
