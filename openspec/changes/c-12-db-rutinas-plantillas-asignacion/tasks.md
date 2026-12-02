# Tasks

> TDD (regla dura 8): en cada grupo, primero el test pgTAP en rojo contra Supabase local (`pnpm db:reset` + `pnpm test:db`), después la migración que lo pone en verde. Toda la migración vive en `supabase/migrations/20261207120000_rutinas.sql` (design D1 a D11). No se empieza hasta que el usuario apruebe el design (governance ALTO).

## 1. Enum, tablas y reglas de datos

- [x] 1.1 Escribir `supabase/tests/180_rutinas_datos.test.sql` (D2, D4, D5, D6). Verificar que falla. Cubre:
  - coherencia de cada tipo de dueño (cadena, persona, plantilla, carpeta);
  - límites de nombre, notas y objetivos;
  - repeticiones fijas contra rango, y rango invertido;
  - tope de 50 ejercicios;
  - qué ejercicio acepta cada tipo de rutina (global, del gimnasio, personal propio, de otra cadena, borrado);
  - carpeta ajena o de otra cadena;
  - `clave` solo en la plataforma, en kebab-case y única;
  - borrar una carpeta deja sus rutinas sin carpeta.
- [x] 1.2 Crear en la migración:
  - el enum `propietario_rutina`;
  - las tablas `carpeta_rutina`, `rutina` y `ejercicio_de_rutina`, con sus checks y los triggers de `actualizado_en`, de carpeta coherente, de ejercicio permitido y de tope de 50;
  - índices por `gimnasio_id`, `usuario_id`, `carpeta_id`, `rutina_id` y `origen_rutina_id`;
  - el unique parcial de `clave`.

  Verificar que 1.1 pasa.
- [x] 1.3 Confirmar que `001_rls_en_todas_las_tablas.test.sql` exige RLS en las tablas nuevas y verificar que pasa.

## 2. Permisos de rutinas, carpetas y ejercicios de rutina

- [x] 2.1 Escribir `supabase/tests/190_rutinas_rls.test.sql` (D3, D6). Verificar que falla. Cubre, para cada tipo de dueño:
  - lectura y escritura del dueño;
  - otro socio de la misma cadena y un socio de otra cadena;
  - la socia de dos cadenas;
  - entrenador, otro entrenador, admin de sede, jefe y superadmin;
  - un socio dado de baja y un pedido sin sesión;
  - la cadena suspendida en solo lectura;
  - columnas no editables;
  - sin `delete` físico de rutinas, y borrado lógico;
  - RN-RU-03 quedó en `200` (necesita la asignación).
- [x] 2.2 Agregar a la migración:
  - `privado.puede_ver_rutina(uuid)` y `privado.puede_escribir_rutina(uuid)`, más las funciones auxiliares por columnas para el `insert`;
  - `enable` y `force` RLS;
  - las políticas de las tres tablas;
  - `grant` por columna: sin dueño, cadena, persona, plantilla ni origen en `update`, y `delete` solo en `carpeta_rutina` y `ejercicio_de_rutina`.

  Verificar que 2.1 pasa.

## 3. Asignaciones y copia

- [x] 3.1 Escribir `supabase/tests/200_rutinas_copiar_asignar.test.sql` (D7, D8). Verificar que falla. Cubre:
  - asignar con consentimiento y sede compartida;
  - rechazo de la asignación:
    - sin consentimiento;
    - a un socio de otra sede;
    - por otro entrenador;
    - de una plantilla o de una rutina borrada;
    - con la cadena suspendida;
  - una sola asignación activa por rutina y socio;
  - desactivar la asignación (el socio deja de ver la rutina);
  - lectura de asignaciones por socio, entrenador y admin;
  - copiar:
    - una plantilla general, una del gimnasio, una del entrenador, una asignada y una propia (con ejercicios, orden, superseries, objetivos y `origen_rutina_id`);
    - omitiendo los ejercicios borrados;
    - editar la copia no cambia el original;
    - copiar algo no visible o borrado da `RUTINA_INEXISTENTE`;
    - con la cadena suspendida, rechazado;
    - sin sesión, rechazado.
- [x] 3.2 Agregar a la migración:
  - la tabla `asignacion_rutina`, con su trigger de coherencia, `desactivada_en`, el unique parcial de activa e índices;
  - RLS, políticas y `grant` por columna (`update` solo de `activa`);
  - `public.copiar_rutina(p_rutina, p_gimnasio)` (`security definer`), con `grant execute` solo a `authenticated`.

  Verificar que 3.1 pasa.

## 4. Seed, tipos y alineación con `packages/shared`

- [x] 4.1 Ampliar `supabase/seed.sql` con los datos ficticios de D10:
  - plantillas generales con `clave`;
  - una plantilla del gimnasio y una del entrenador;
  - una rutina asignada con su asignación;
  - una carpeta con una rutina del socio.

  Verificar con `pnpm db:reset` sin errores y `pnpm test:db` en verde, incluido `120_consentimientos` sin cambios.
- [x] 4.2 Regenerar `packages/shared/src/database.types.ts` con `pnpm db:types`. Agregar `PROPIETARIOS_RUTINA` en `packages/shared/src/dominio/enums.ts` y extender `enums-db.test.ts` para compararlo con el enum de la base. Verificar con `pnpm test`, `pnpm lint` y `pnpm typecheck` en verde.

## 5. Documentación

- [x] 5.1 Actualizar la KB y el roadmap. Verificar releyendo los tres textos:
  - en `knowledge-base/04_modelo_de_datos.md`, `gimnasio_id` en `carpeta_rutina` y `rutina`, `clave` en `rutina` y `gimnasio_id` y `desactivada_en` en `asignacion_rutina`;
  - en la entrada de C-10 de `CHANGES.md`, la carga de las plantillas generales por `clave` (D9).

## Workflow follow-up

- Commit en la rama `change/c-12-db-rutinas-plantillas-asignacion`, PR, merge y archivo de la spec `rutinas-y-plantillas` (con el Purpose escrito a mano).
- Después: proponer C-13 `mobile-rutinas` (visual, con mockup).
