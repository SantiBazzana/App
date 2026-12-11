# Design

## Decisiones confirmadas por el usuario (2026-12-11)

- Solo el entrenador asigna. El Jefe y los admins de sede ven las asignaciones activas de su alcance, sin poder cambiarlas.
- Asignar una plantilla a varios socios crea una rutina por socio ("<plantilla> · <nombre visible>"). Es todo o nada, con hasta 50 socios por vez.
- Borrar una rutina para asignar desactiva sus asignaciones. Las copias de los socios no cambian.

## Context

- **Base (C-12)**: `rutina` con cuatro dueños (`plataforma`, `gimnasio`, `entrenador`, `socio`), `ejercicio_de_rutina` con los triggers de ejercicio permitido y tope de 50, `asignacion_rutina` con su trigger de coherencia, la unicidad parcial (una activa por rutina y socio) y las políticas. Sigue valiendo lo de `openspec/changes/archive/2026-12-02-c-12-db-rutinas-plantillas-asignacion/design.md` (D3, D7 y D8).
- **App (C-13)**: `guardar_rutina` (solo socio, `security invoker`) y `rutinas_app` con el nombre visible del entrenador. La app ya muestra "De tu entrenador" y "Explorar".
- **Panel (C-35 a C-38)**: el patrón de las secciones es una página en `app/(panel)/panel/[cadena]/<sección>`, un servicio en `lib/panel/<sección>.ts` con tests de integración contra la base local, guardas por sección (`guardas.ts`) y acciones con el envoltorio de `accion.ts`. Rutinas figura como "Pronto" en `secciones.ts`.
- **Socios del entrenador (C-36)**: `socios_de_mi_alcance` devuelve al entrenador los socios de sus sedes con `compartir_entrenador` vigente (`privado.es_entrenador_de`).

## Goals / Non-Goals

**Goals:**
- Que la base siga siendo la única que decide permisos: el panel muestra u oculta acciones, pero cada RPC vuelve a validar.
- Reutilizar las validaciones de C-12/C-13 (`packages/shared/src/validacion/rutina.ts`) y la conversión de unidades, sin duplicar fórmulas.

**Non-Goals:**
- Gestionar las plantillas de la plataforma desde la web: lo hace el superadmin en C-44 (hoy por seed o C-10).
- Avisar al socio por push cuando le asignan una rutina: C-43.
- Ver el progreso del socio sobre la rutina asignada: C-40.
- Carpetas para el staff: las carpetas siguen siendo solo del socio.
- Cambios en la app móvil.

## Decisions

### D1. Tres RPC nuevas, `security invoker` donde alcanza la RLS

**`guardar_rutina_panel(p_rutina, p_gimnasio, p_tipo, p_nombre, p_notas, p_ejercicios) returns uuid`**:
- `p_tipo` es `plantilla_gimnasio`, `plantilla_entrenador` o `para_asignar`.
- Mismo cuerpo que `guardar_rutina`: inserta o actualiza, y después borra y vuelve a insertar los ejercicios.
- `security invoker`: los permisos de escritura de C-12 ya distinguen gimnasio (jefe y admins) de entrenador (su dueño). Los triggers validan el ejercicio permitido y el tope.
- Exige explícitamente:
  - el rol que corresponde al tipo;
  - la cadena activa;
  - que una rutina existente tenga el mismo tipo (`RUTINA_INEXISTENTE` si no la encuentra con ese dueño y tipo).

*Alternativa descartada*: generalizar `guardar_rutina` con un parámetro de dueño. Mezcla el contrato de la app con el del panel y obliga a tocar la app y sus tests.

**`asignar_rutina(p_rutina, p_gimnasio, p_socios uuid[]) returns table (socio_id uuid, rutina_id uuid, asignacion_id uuid)`**:
- `p_gimnasio` hace falta porque una plantilla general no tiene cadena.
- `security definer`, porque tiene que leer la plantilla y el nombre del socio.
- Exige que la persona sea entrenadora activa en la cadena de la rutina y que la cadena esté activa.
- Rutina de origen:
  - si es plantilla (de la plataforma, o del gimnasio o de un entrenador de la misma cadena), crea por socio una rutina `entrenador` para asignar, llamada `"<nombre> · <nombre del socio>"`, con `origen_rutina_id` y los ejercicios no borrados (la misma copia que `copiar_rutina`, D8 de C-12), y la asigna;
  - si es una rutina para asignar del propio entrenador, la asigna tal cual;
  - cualquier otra, o una borrada: `RUTINA_INEXISTENTE`.
- Por socio exige `privado.es_entrenador_de(socio, cadena)`, y que no tenga ya una asignación activa de esa rutina. Si no se cumple, falla con `SOCIO_NO_ASIGNABLE` o `YA_ASIGNADA` y el id del socio en el detalle. La transacción entera se revierte (todo o nada).
- Tope de 50 socios por llamada (`DATOS_INVALIDOS`).
- Si el nombre resultante pasa los 80 caracteres, se recorta el nombre de la plantilla, no el del socio.

**`borrar_rutina_panel(p_rutina) returns void`**:
- `security invoker`;
- marca `borrado_en`;
- si es una rutina para asignar, en el mismo paso desactiva sus asignaciones activas (`activa = false`; `desactivada_en` lo pone el trigger).

Desactivar una asignación sigue siendo un `update` directo con la política de C-12. No hace falta RPC.

### D2. Nombre del socio en la copia

Se usa el nombre visible del socio (nombre y la inicial del apellido, como `rutinas_app` hace con el entrenador), así el título no expone el apellido completo a otros miembros del staff que vean el listado de asignaciones. El entrenador puede renombrar la rutina después.

### D3. Listados

- **Rutinas del panel**: RPC `rutinas_del_panel(p_gimnasio)`, `security invoker` (la RLS de C-12 decide qué se ve). Devuelve generales, plantillas del gimnasio y de entrenadores de la cadena, y solo las rutinas para asignar de quien llama; nunca rutinas de socios. Trae la cantidad de ejercicios, los tres primeros nombres (el resumen lo arma `resumenDeEjercicios` de `packages/shared`), el autor con `privado.nombre_de_entrenador` de C-13 y las asignaciones activas. *(Ajuste del apply, 2026-12-11: una RPC en lugar de lecturas directas, para traer conteos y autor en una sola consulta.)*
- **Asignaciones del entrenador**: RPC `mis_asignaciones(p_gimnasio)`, `security definer`, solo para el rol entrenador: sus asignaciones activas e inactivas con el nombre visible del socio (aunque haya retirado el consentimiento).
- **Asignaciones de la cadena** (admins): RPC `asignaciones_de_mi_alcance(p_gimnasio, p_entrenador, p_sede)`, `security definer`, que reutiliza `privado.gestiona_cadena` y el alcance por sede de `socios_de_mi_alcance`. Devuelve solo las asignaciones activas, con rutina, entrenador, socio, sedes y fecha. No toca entrenamientos.

### D4. Rutas del panel

Bajo `app/(panel)/panel/[cadena]/rutinas/`:
- `page.tsx`: pestañas según el rol (D5);
- `nueva/page.tsx` y `[id]/editar/page.tsx`: editor;
- `[id]/page.tsx`: detalle con "Asignar", "Duplicar", "Editar" y "Borrar", según los permisos;
- `[id]/asignar/page.tsx`: elegir socios y confirmar;
- `asignaciones/page.tsx`: listado de la cadena (admins).

La guarda por sección ya es `rutinas`. Además, cada acción valida el rol específico (D6).

### D5. Pestañas según el rol

- **Entrenador**: "Mis rutinas" (sus plantillas y rutinas para asignar, con filtro por tipo), "Del gimnasio", "Generales", "De otros entrenadores" y "Mis asignaciones".
- **Jefe y admin de sede**: "Del gimnasio", "Generales" y "Asignaciones".
- **Admin que además es entrenador**: la unión.

Las acciones se calculan con una función pura `accionesDeRutina(rutina, roles, uid)` en `lib/panel/rutinas.ts`, con su test unitario, para que la interfaz y las guardas no se contradigan.

### D6. Acciones del servidor

Se usa el envoltorio de `accion.ts` (C-35): valida con Zod y verifica la sección y el rol. Después llama a la RPC y traduce los códigos de error a textos de `i18n/es-AR.ts`.

Los códigos son:
- los que ya existen: `SIN_PERMISO`, `RUTINA_INEXISTENTE`, `DATOS_INVALIDOS` y `CADENA_SUSPENDIDA`;
- los nuevos: `SOCIO_NO_ASIGNABLE` y `YA_ASIGNADA`, con el nombre del socio en el mensaje.

### D7. Editor web

Un componente cliente `EditorRutina` con:
- un buscador de ejercicios (globales y del gimnasio, con la búsqueda sin acentos de C-09, en un diálogo de selección múltiple);
- una lista ordenable con "Subir" y "Bajar", y arrastre con teclado accesible;
- un agrupador de superseries igual al de la app (`packages/shared/src/rutinas/superseries.ts`);
- campos de objetivo según el tipo de ejercicio.

Valida con `rutinaSchema` antes de enviar y muestra el error junto al campo. El peso pasa por la conversión de `packages/shared` según la unidad del perfil y se envía en kg (regla dura 7). Avisa antes de salir con cambios sin guardar (`beforeunload` y en la navegación interna).

### D8. Duplicar

"Duplicar" en el panel crea una rutina del mismo tipo con el dueño de quien duplica:
- el admin duplica una plantilla del gimnasio en otra plantilla del gimnasio;
- el entrenador duplica cualquier rutina que ve en una rutina suya, eligiendo el tipo.

Se implementa con `guardar_rutina_panel` pasando los ejercicios leídos, sin una RPC aparte.

### D9. Pruebas

pgTAP `supabase/tests/500_panel_rutinas.test.sql`:
- cada rol contra cada tipo en las tres RPC;
- todo o nada con un socio no asignable;
- `YA_ASIGNADA`;
- plantilla de otra cadena;
- cadena suspendida;
- borrar una rutina para asignar desactiva sus asignaciones y no toca las copias;
- el socio sigue sin poder editar la rutina asignada;
- `asignaciones_de_mi_alcance` por sede.

Se suman las RPC nuevas a la matriz de acceso de C-26 (`_matriz.psql`) si la matriz enumera RPC.

Web:
- Vitest de `accionesDeRutina` y de la conversión en el editor;
- integración de `lib/panel/rutinas.ts` contra la base local;
- e2e de Playwright: la entrenadora asigna una plantilla a dos socios y el admin ve las asignaciones.

## Risks / Trade-offs

- [Una plantilla asignada a muchos socios genera muchas rutinas] → Es a propósito: el entrenador ajusta cada una. El tope de 50 por llamada acota el costo de una transacción.
- [Editar una rutina para asignar cambia lo que ve el socio sin avisarle] → El editor avisa al entrenador antes de guardar. El aviso al socio llega con C-43.
- [El nombre visible del socio en el título de la rutina queda fijo aunque el socio cambie su nombre] → Es un título editable, no un dato vinculado. Se acepta.
- [`security definer` en `asignar_rutina`] → `search_path` vacío, permisos verificados al principio y `execute` solo para `authenticated`, como las RPC de C-12.

## Migration Plan

- Una migración nueva (`20261227120000_panel_rutinas.sql`), sin cambios de esquema en tablas. Solo funciones y `grant`.
- Volver atrás: `drop function` de las cuatro funciones. No hay datos que migrar.
- Regenerar `packages/shared/src/database.types.ts`.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-11)
- Mockups: `openspec/changes/c-39-panel-plantillas-asignacion-rutinas/mockups/` (`index.html`, `README.md`)
- Approval: approved (2026-12-11, by user)
- Preview: rendered (2026-12-11, `mockups/previews/`, 1440 × 900 y 390 × 844, temas oscuro y claro)
- Visual verify: passed (2026-12-11, `mockups/verify/`, 1440 × 900 y 390 × 844, pantallas 1 a 9 con 6b y 7 en lista y diálogo; sin errores de consola ni pedidos fallidos). Diferencias menores aceptadas: fechas en el formato del panel ("11 dic 2026" en vez de "3/12"); en el selector de ejercicios la búsqueda y el equipamiento van en dos renglones; en el teléfono, el filtro "Todos los entrenadores" se corta. Corregido durante la verificación: el diálogo de desactivar heredaba la alineación a la derecha de la columna Acciones (`.dialogo` ahora alinea a la izquierda).

Pantallas a maquetar:
1. Rutinas del entrenador.
2. Rutinas del admin.
3. Detalle de una plantilla.
4. Editor.
5. Selector de ejercicios.
6. Asignar a socios, con su error de todo o nada.
7. Mis asignaciones.
8. Asignaciones de la cadena.
9. Confirmación de borrado.

Cada una, en oscuro y claro, a 1440 × 900 y 390 × 844.
