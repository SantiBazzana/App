## Why

C-09 dejó en la base la biblioteca de ejercicios (globales, del gimnasio y personales), con búsqueda sin acentos y duplicado, pero el socio todavía no la ve. Sin una biblioteca en la app no se pueden armar rutinas (C-13) ni entrenar (C-16): es el siguiente paso del camino crítico (US-010 y US-011).

## What Changes

- **Biblioteca en la app** (US-010):
  - pantalla nueva "Ejercicios", a la que se entra desde la pestaña Entrenamiento;
  - buscador por nombre (sin acentos ni mayúsculas, tolera errores de tipeo) con filtros de equipamiento y músculo, sobre la RPC `buscar_ejercicios` de C-09, paginado;
  - sin texto ni filtros muestra "Recientes" (vacío hasta que C-14 agregue la RPC) y la lista completa de la A a la Z;
  - estados: cargando, sin resultados, sin conexión con reintento.
- **Ficha del ejercicio**:
  - foto (o un marcador con el ícono del músculo si no tiene), equipamiento, músculos, tipo y qué se registra en cada serie;
  - instrucciones y errores comunes;
  - "Tu historial" con un estado vacío hasta que existan entrenamientos (C-14 a C-17);
  - acciones: duplicar (cualquier ejercicio) y, en los personales propios, editar y borrar.
- **Crear y editar un ejercicio personal** (US-011):
  - obligatorios nombre, equipamiento, músculo primario y tipo;
  - opcionales músculos secundarios, instrucciones, errores comunes y una foto;
  - validación con el esquema Zod compartido y mensaje claro si el nombre ya está usado.
- **Duplicar** con la RPC `duplicar_ejercicio` y abrir la copia para editarla. **Borrar** un personal es lógico (`borrado_en`).
- **Foto del ejercicio personal** (movido desde C-09):
  - bucket privado de Storage `ejercicios-media` con sus políticas, en una migración;
  - la foto se elige de la galería o se saca con la cámara y se comprime antes de subirla;
  - se muestra con URLs firmadas de vida corta (RN-PV-03).
- Textos nuevos en el módulo es-AR y etiquetas de los enums desde `@app/shared`.
- Dependencias nuevas en la app: TanStack Query (ya previsto en el stack) y `expo-image-picker` / `expo-image-manipulator`.

## Capabilities

### New Capabilities
- `ejercicios-en-la-app`: cómo el socio busca, filtra, consulta, crea, edita, duplica y borra ejercicios desde la app de su cadena.

### Modified Capabilities
- `biblioteca-de-ejercicios`: se agrega la foto del ejercicio (quién la sube, quién la ve, formato y tamaño).

## Impact

- **App móvil**:
  - pantallas nuevas en `apps/mobile/src/app/ejercicios/` (lista, ficha, nuevo y editar);
  - componentes y la capa de datos en `apps/mobile/src/lib/ejercicios.ts`;
  - fila de acceso en `(tabs)/entrenamiento.tsx` y textos en `i18n/es-AR.ts`.
- **Base de datos**: migración nueva con el bucket `ejercicios-media` y sus políticas de `storage.objects`, con tests pgTAP.
- **`packages/shared`**: el esquema `ejercicioPersonalizadoSchema` suma instrucciones y errores comunes opcionales.
- **Fuera de alcance**:
  - "Recientes" con datos (C-14) y el historial personal (C-17);
  - imágenes de los ejercicios globales (PA-04) y la carga de media de los ejercicios del gimnasio desde el panel (Fase 3);
  - videos;
  - uso sin conexión (C-15);
  - escanear el QR de una máquina.
- **Governance MEDIO**, con un punto a revisar: las políticas del bucket (datos privados del socio).
