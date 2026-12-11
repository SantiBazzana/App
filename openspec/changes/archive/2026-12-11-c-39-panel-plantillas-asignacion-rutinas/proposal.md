# Proposal

## Why

C-12 dejó en la base las plantillas del gimnasio y del entrenador, las rutinas para asignar y la tabla `asignacion_rutina` con sus permisos. Pero nadie puede usarlas sin SQL: la sección Rutinas del panel figura como "Pronto", y hoy la única asignación es la del seed (IN-05). US-074 y la parte de Fase 3 de US-022 piden que el gimnasio arme sus plantillas y que el entrenador asigne rutinas a sus socios desde el panel. Con el marco del panel (C-35) y los socios visibles para el entrenador (C-36), toca abrir la sección **Rutinas**.

## What Changes

- **Sección Rutinas del panel** (`/panel/[cadena]/rutinas`), para todo el staff, con lo que cada rol puede hacer según la matriz RBAC (`knowledge-base/03`):
  - **Plantillas del gimnasio**: el Jefe y los admins de sede las crean, editan y borran. El entrenador las ve y puede asignarlas, pero no editarlas.
  - **Mis plantillas y rutinas** (entrenador): crea, edita y borra sus plantillas y sus rutinas para asignar.
  - **Plantillas generales** de la plataforma: todo el staff las ve y el entrenador puede asignarlas. Las edita solo el superadmin, fuera de este change (C-44).
  - **Editor de rutina** en la web: nombre, notas, ejercicios de la biblioteca (globales y del gimnasio) con objetivos, orden y superseries, con las mismas reglas que la app (C-12, C-13). El peso se muestra en la unidad de la persona y se guarda en kg.
- **Asignar a socios** (solo el entrenador):
  - desde una plantilla (general, del gimnasio o de cualquier entrenador de la cadena) o desde una rutina para asignar suya;
  - elige uno o varios socios entre los que le comparten sus datos en sus sedes (los mismos que ve en Socios);
  - asignar una plantilla crea, por cada socio, una rutina para asignar del entrenador con el nombre "<plantilla> · <nombre del socio>", que puede ajustar después sin tocar la plantilla ni las de otros socios;
  - ve sus asignaciones (activas e inactivas) y puede desactivar una.
- **Asignaciones de la cadena** (Jefe y admins de sede): listado de solo lectura de las asignaciones activas de su alcance, con rutina, entrenador, socio y fecha. Sin datos de entrenamientos ni de alimentación.
- **Base de datos**:
  - RPC `guardar_rutina_panel` para guardar en un paso una plantilla del gimnasio, o una plantilla o rutina para asignar del entrenador, con sus ejercicios.
  - RPC `asignar_rutina` que copia la plantilla para cada socio y crea las asignaciones en una sola transacción. Todo o nada.
  - RPC `borrar_rutina_panel`: borrado lógico. Al borrar una rutina para asignar se desactivan sus asignaciones.
  - Sin tablas nuevas.
- **App móvil**: sin cambios. La rutina asignada ya aparece en "De tu entrenador" con su nombre (C-13), y las plantillas nuevas en "Explorar".

## Capabilities

### New Capabilities
- `rutinas-en-el-panel`: la sección Rutinas del panel. Qué ve y hace cada rol, el editor web, asignar a uno o varios socios, desactivar y el listado de asignaciones de la cadena.

### Modified Capabilities
- `rutinas-y-plantillas`: requisitos nuevos:
  - "Asignar una plantilla a varios socios", que crea una rutina para asignar por socio;
  - "Solo el entrenador asigna";
  - "Guardar una rutina desde el panel";
  - "Borrar una rutina para asignar".

  "Asignar una rutina a un socio" no cambia.
- `panel-del-gimnasio`: en "Navegación por rol", Rutinas pasa a disponible.

## Impact

- **Base de datos**: migración `20261227120000_panel_rutinas.sql` con las tres RPC. pgTAP `500_panel_rutinas.test.sql`:
  - asignar solo a socios propios, de su sede y con consentimiento;
  - todo o nada con varios socios;
  - el socio no edita el original;
  - el admin no asigna;
  - acceso cruzado entre cadenas y roles;
  - cadena suspendida.
  - Se amplía la matriz de acceso de C-26 si corresponde.
- **Web**:
  - páginas `app/(panel)/panel/[cadena]/rutinas/` (listado, editor, asignar y asignaciones) y sus acciones;
  - `lib/panel/rutinas.ts`;
  - `secciones.ts`;
  - textos en `i18n/es-AR.ts`.
- **Compartido**: se reutilizan los esquemas Zod de rutina de `packages/shared` (C-12/C-13) y la conversión de unidades. No se duplican cálculos.
- **Visual: sí**. Requiere mockups aprobados antes de `apply` (política `system-and-mockups`, design system rev. 1).
- **Governance**: MEDIO.
