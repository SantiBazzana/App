# Proposal

## Why

Todo lo que hace el socio en el gimnasio gira alrededor de un ejercicio: la biblioteca (C-11), las rutinas (C-12, C-13) y el entrenamiento en vivo (C-14 a C-16). Hoy la base no tiene dónde guardarlos. C-09 crea la base de datos de ejercicios y máquinas, con su aislamiento entre cadenas, y es la dependencia que destraba el camino crítico (C-11 espera solo a este change).

## What Changes

- **Ejercicios en tres ámbitos** (RN-EJ-05):
  - **global**: la biblioteca de la plataforma; la leen todos, la gestiona solo el superadmin (la carga C-10);
  - **del gimnasio**: los crean los administradores de la cadena y los ven todos sus miembros;
  - **personal**: privado del socio, **dentro de la cadena de la app** (DD-13: cada cadena tiene sus propios datos).
- Cada ejercicio guarda nombre, equipamiento, músculo primario, músculos secundarios, tipo (los 8 de RN-EJ-03), instrucciones, errores comunes, ruta de la imagen o video, `duplicado_de` y borrado lógico. Los valores permitidos son los mismos de `packages/shared` (C-03).
- **Duplicar un ejercicio** (RN-EJ-06): la copia es personal y editable y recuerda de cuál vino.
- **Búsqueda sin acentos** por nombre ("press bANCA" encuentra "Press de banca"), con filtros de equipamiento y músculo, que devuelve en una sola lista los globales, los del gimnasio y los personales que la persona puede ver.
- **Máquinas por sede** con código QR único y los ejercicios que se hacen en cada una. Es un módulo opcional por cadena (RN-EJ-09): con el módulo apagado no se pueden cargar máquinas.
- Clave estable para los ejercicios globales, para que el importador de C-10 pueda recargar la biblioteca sin duplicarla.
- Seed de desarrollo con algunos ejercicios de cada ámbito y una máquina de ejemplo (datos ficticios).
- Tests pgTAP de los tres ámbitos, del acceso cruzado entre cadenas y entre roles, de la cadena suspendida y de la búsqueda.

## Capabilities

### New Capabilities
- `biblioteca-de-ejercicios`: quién ve, crea, edita, duplica y borra ejercicios de cada ámbito, y cómo se buscan.
- `maquinas-de-la-sede`: inventario de máquinas por sede, su QR y sus ejercicios, condicionado al módulo de la cadena.

### Modified Capabilities
<!-- Ninguna: la validación de ejercicios de `validacion-de-datos-de-dominio` se reusa tal cual; la base aplica las mismas reglas. -->

## Impact

- **Base**: una migración nueva (enums, `ejercicio`, `maquina`, `maquina_ejercicio`, extensiones `pg_trgm` y `unaccent`, índices, políticas RLS y RPC de búsqueda y de duplicado), seed de desarrollo y tests pgTAP.
- **`packages/shared`**: tipos de la base regenerados y un test que verifica que los enums de la base coinciden con los de `enums.ts`.
- **Sin cambios visuales**: no hay pantallas (llegan en C-11 y C-38). No requiere mockup.
- **Governance ALTO**: no se escribe la migración hasta que el usuario apruebe este plan.
- **Cambios de alcance respecto de `CHANGES.md`** (ver design):
  - la RPC de "recientes" pasa a C-14, porque los recientes salen de los entrenamientos, que todavía no existen (D7);
  - el bucket de Storage para la imagen del ejercicio personal queda en C-11, que es donde se sube (D9).
