# Proposal

## Why

El socio entrena con rutinas: las arma él, las copia de una plantilla o se las asigna su entrenador (RN-RU-01 a RN-RU-04). Hoy la base no tiene dónde guardarlas. C-13 (pantallas de rutinas) y C-14 a C-16 (entrenamiento en vivo) dependen de este modelo. C-12 crea las tablas, sus permisos y la copia de plantillas, y deja cargadas por seed una rutina asignada de ejemplo, porque la asignación desde el panel llega en la Fase 3 (IN-05).

## What Changes

- **Carpetas de rutinas** del socio, con nombre y orden, dentro de la cadena de la app (DD-13).
- **Rutinas con cuatro dueños posibles** (columna `propietario`):
  - **plataforma**: plantillas generales; las leen todos, las gestiona el superadmin;
  - **gimnasio**: plantillas de la cadena; las gestionan el Jefe de Administradores y los administradores de sede;
  - **entrenador**: sus plantillas, que ve toda la cadena, y las rutinas que arma para asignar;
  - **socio**: sus rutinas privadas ("Mis rutinas").
- **Ejercicios de la rutina** en orden, con superseries y circuitos (mismo número de grupo, RN-RU-02) y objetivos por ejercicio: series, peso, repeticiones fijas o en rango, duración, distancia, descanso y notas (RN-RU-01).
- **Asignación de rutinas**: un entrenador asigna una rutina suya a un socio que le comparte sus datos. El socio la ve y la copia, pero no la edita (RN-RU-03).
- **Copiar una rutina a "Mis rutinas"**: una RPC copia, con sus ejercicios, cualquier rutina que el socio puede ver (plantilla o asignada). La copia recuerda de dónde vino, y editarla no cambia el original (RN-RU-04).
- **Términos y condiciones**: se suma la sección "Rutinas que armás vos" (el gimnasio no revisa las rutinas que arma el socio) y la versión pasa a `2026-12-provisorio-2`, a pedido del usuario (design D12).
- **Seed de desarrollo** (datos ficticios):
  - plantillas generales Torso/Pierna, Empuje/Tracción/Pierna y Cuerpo completo para principiantes;
  - una plantilla del gimnasio y una del entrenador;
  - una rutina asignada de ejemplo (IN-05);
  - una carpeta con una rutina del socio.
- **Tests pgTAP**:
  - cada tipo de dueño;
  - acceso cruzado entre cadenas y entre roles;
  - cadena suspendida;
  - copia;
  - el socio no edita la rutina asignada pero sí la copia.

## Capabilities

### New Capabilities
- `rutinas-y-plantillas`: carpetas, rutinas por tipo de dueño, ejercicios con objetivos y superseries, quién ve y edita cada una, asignación del entrenador y copia a "Mis rutinas".

### Modified Capabilities
<!-- Ninguna: los ejercicios de `biblioteca-de-ejercicios` se usan tal cual; su borrado lógico ya protege a las rutinas que los usan. -->

## Impact

- **Base**: una migración nueva con:
  - el enum `propietario_rutina`;
  - las tablas `carpeta_rutina`, `rutina`, `ejercicio_de_rutina` y `asignacion_rutina`;
  - índices, triggers de coherencia y políticas RLS;
  - la RPC de copia.

  También seed de desarrollo y tests pgTAP.
- **`packages/shared`**:
  - tipos de la base regenerados;
  - el enum `propietario_rutina` en `enums.ts`;
  - la comparación de enums de la base con los de `enums.ts` (test existente) se extiende al enum nuevo.
- **Sin cambios visuales**: las pantallas llegan en C-13. No requiere mockup.
- **Governance ALTO**: no se escribe la migración hasta que el usuario apruebe este plan.
- **Diferencias con `CHANGES.md`** (detalle en design):
  - `carpeta_rutina` y `rutina` llevan `gimnasio_id` aunque la KB no lo lista, porque los datos del socio son por cadena (DD-13) (D1);
  - las rutinas generales llevan una `clave` estable, como los ejercicios globales, para que C-10 pueda cargarlas en producción sin duplicarlas (D9);
  - la RPC para asignar desde el panel no entra: llega con el panel del entrenador (IN-05). C-12 deja la tabla y sus permisos (D7).
