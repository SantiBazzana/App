# Proposal

## Why

Hoy la biblioteca global de ejercicios (C-09) tiene solo los 12 ejercicios del seed de desarrollo, y las plantillas generales (C-12) existen solo en ese seed. Para el release de la Fase 1 (GATE 12) el socio necesita encontrar cualquier ejercicio común del gimnasio y arrancar con una plantilla armada. RN-EJ-01 pide al menos 300 ejercicios que cubran todos los grupos musculares, todos los equipamientos y cardio.

Decisiones del usuario (2026-12-08):
1. **PA-04**: se lanza **sin imágenes**. `media_path` queda vacío y la app sigue mostrando el marcador con la inicial del músculo primario. Las imágenes, propias o con licencia (RN-EJ-07), entran en un change aparte cuando haya material.
2. **Contenido propio**: nombres, instrucciones y errores comunes se escriben desde cero en español rioplatense, con los nombres de uso común en los gimnasios de Argentina. No se copia nada de otras apps (regla dura 12).
3. **Revisión**: un entrenador revisa las instrucciones antes del lanzamiento. Queda como pendiente de C-49; no bloquea C-10.

## What Changes

- **Biblioteca versionada** (`data/ejercicios/ejercicios.json`): al menos 300 ejercicios globales, cada uno con clave estable, nombre, equipamiento, músculo primario, secundarios, tipo, instrucciones y errores comunes. Incluye los 12 del seed con la misma clave y el mismo nombre.
- **Plantillas generales** (`data/ejercicios/plantillas.json`): Torso/Pierna (2 días), Empuje/Tracción/Pierna (3 días) y Cuerpo completo para principiantes, con sus ejercicios referidos por clave y sus objetivos. Usan las claves de rutina del seed, así que recargar no las duplica (C-12, design D9).
- **Validación en `@app/shared`**: esquemas Zod del ejercicio global y de la plantilla general, y una revisión de toda la biblioteca: cantidad mínima, claves y nombres sin duplicar (sin distinguir acentos ni mayúsculas, como la base), cobertura de todos los músculos, equipamientos y tipos, y plantillas que apuntan a ejercicios existentes con objetivos que corresponden a su tipo.
- **Carga idempotente**: dos funciones de la base, solo para la service role. `importar_ejercicios` inserta o actualiza por clave. `importar_plantillas` inserta o actualiza la plantilla por clave y reemplaza sus ejercicios. Volver a cargar no duplica nada, no revive lo que el superadmin dio de baja, no toca la foto y no cambia el tipo de un ejercicio que ya existe (lo informa para que lo decida una persona).
- **Comando** `pnpm tools:importar-ejercicios` con `revisar` (sin base) y `cargar`.
- **Tests**: pgTAP de las dos funciones; Vitest de los esquemas y de la revisión; un test que revisa la biblioteca versionada completa; y una prueba de integración que carga dos veces contra la base local.

## Capabilities

### New Capabilities
- `importacion-de-ejercicios`: contenido de la biblioteca global y de las plantillas generales, su validación y su carga idempotente.

### Modified Capabilities
<!-- Ninguna: la clave estable de ejercicios y plantillas ya está en biblioteca-de-ejercicios y rutinas-y-plantillas. -->

## Impact

- **Base**: una migración con `importar_ejercicios` e `importar_plantillas` (solo service role) y su test pgTAP. Tipos regenerados. Sin tablas nuevas.
- **`packages/shared`**: esquemas y revisión de la biblioteca.
- **`tools/`**: `importar-ejercicios.ts` y su comando en `package.json`. La service role solo se usa ahí (regla dura 2).
- **`data/ejercicios/`**: biblioteca y plantillas.
- **Docs**: `data/importadores/README.md`, PA-04 en la KB, CHANGES.md (C-10 y el pendiente de revisión en C-49).
- **UI**: ninguna. La ficha y la lista ya muestran el marcador cuando no hay foto.
- **Dependencias**: ninguna nueva.
- **Fuera de alcance**: imágenes y animaciones (PA-04), sinónimos de ejercicios, plantillas del gimnasio y la carga en producción (se corre el mismo comando en el go-live, C-49).
