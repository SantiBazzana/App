# Design

> **Aprobación**: plan aprobado por el usuario el 2026-12-02 (D1 a D12). El aviso de "rutina no verificada por el gimnasio" que pidió el usuario va dentro de los términos y condiciones (D12): no hay casilla aparte.

## Context

- **C-02** dejó el patrón de permisos:
  - funciones `privado.*` `security definer` con `search_path` vacío (`es_superadmin`, `es_miembro`, `gimnasio_activo`, `exigir`, `exigir_cadena_activa`, `usuario_actual`);
  - políticas RLS que las llaman;
  - `grant` por columna;
  - borrado lógico con `borrado_en`;
  - cadena suspendida = solo lectura.
- **C-06** dejó `privado.es_entrenador_de(socio, gimnasio)`: el entrenador comparte una sede activa con el socio, y el socio dio `compartir_entrenador` en esa cadena (RN-CO-03).
- **C-09** dejó los ejercicios en tres ámbitos (global, del gimnasio, personal por cadena), con borrado lógico "para no romper rutinas", y `duplicar_ejercicio` como modelo de RPC de copia.
- **DD-13 / C-51**: cada cadena tiene su app y sus datos. Lo del socio (ejercicios personales, perfil) vive dentro de una cadena.
- **IN-05**: en la Fase 1 el socio ve rutinas asignadas cargadas por seed; asignar desde el panel llega en la Fase 3.
- **Permisos de la KB** (03 §matriz):
  - rutinas propias y carpetas: CRUD del socio;
  - plantillas: el socio lee, el entrenador gestiona las suyas, el admin las del gimnasio y el superadmin las generales;
  - rutina asignada: el socio lee y copia, el entrenador hace CRUD sobre sus asignados, el admin lee.

## Goals / Non-Goals

**Goals:**
- Tablas, enum, índices, triggers y RLS de carpetas, rutinas, ejercicios de rutina y asignaciones.
- RPC para copiar una rutina visible a "Mis rutinas", con sus ejercicios.
- Seed con plantillas y una rutina asignada, para que C-13 tenga datos.

**Non-Goals:**
- Pantallas de rutinas (C-13) y del panel (C-38 a C-40).
- La validación Zod del formulario de rutina en `packages/shared`: llega con el formulario de C-13 y usa los mismos límites que este design (D5).
- La RPC para asignar desde el panel (D7).
- Cargar plantillas generales en producción: lo hace C-10 con la clave estable (D9).

## Decisions

### D1. Todo lo del socio vive dentro de una cadena

`carpeta_rutina` y `rutina` llevan `gimnasio_id`, aunque la KB no lo lista. Pasa lo mismo que con el ejercicio personal (C-09 D2):
- la persona que es socia de dos cadenas tiene rutinas separadas en cada app;
- las rutinas pueden usar los ejercicios del gimnasio y los personales de esa cadena;
- C-25 exporta y borra por cadena.

Solo las rutinas de la plataforma no tienen cadena.

### D2. Una tabla `rutina` con `propietario` y check de coherencia

| `propietario` | `gimnasio_id` | `usuario_id` | `es_plantilla` | `carpeta_id` |
|---|---|---|---|---|
| `plataforma` | null | null | true | null |
| `gimnasio` | obligatorio | null | true | null |
| `entrenador` | obligatorio | el entrenador | true o false | null |
| `socio` | obligatorio | el socio | false | opcional |

- Una rutina del entrenador con `es_plantilla = true` es una plantilla que ve toda la cadena (US-021).
- Con `es_plantilla = false` es una rutina para asignar, que ven solo el entrenador, los socios asignados y los admins.
- Solo las rutinas del socio van en carpetas. La carpeta tiene que ser del mismo socio y de la misma cadena (trigger).
- Columnas:
  - `nombre`: 1 a 80 caracteres, sin espacios en los extremos;
  - `notas`: hasta 2000;
  - `orden`;
  - `origen_rutina_id`: de qué rutina se copió;
  - `clave` (D9);
  - `creado_en`, `actualizado_en` y `borrado_en`.
- El nombre **no** es único: copiar dos veces la misma plantilla deja dos rutinas con el mismo nombre, y el socio las renombra si quiere.
- `propietario`, `gimnasio_id`, `usuario_id`, `es_plantilla` y `origen_rutina_id` no se editan después de crear la rutina (`grant` por columna).

*Alternativa descartada*: una tabla por tipo de dueño. Obligaría a claves foráneas polimórficas en asignaciones y en los entrenamientos de C-14.

### D3. Quién ve y quién escribe cada rutina

| Rutina | Ve | Escribe (con la cadena activa) |
|---|---|---|
| plataforma | todos los usuarios con sesión | superadmin |
| gimnasio | miembros activos de la cadena y superadmin | Jefe de Administradores y administradores de sede |
| entrenador, plantilla | miembros activos de la cadena y superadmin | su entrenador, mientras tenga el rol activo |
| entrenador, para asignar | su entrenador, los socios con una asignación activa, el Jefe de Administradores y los administradores de sede | su entrenador, mientras tenga el rol activo |
| socio | solo su dueño, mientras sea socio activo de la cadena | su dueño |

- **Funciones**: dos funciones `privado.puede_ver_rutina(id)` y `privado.puede_escribir_rutina(id)`, `security definer`. Las usan las políticas de `rutina` y de `ejercicio_de_rutina`, que hereda los permisos de su rutina.
- **Administradores**: leen las rutinas para asignar de **toda la cadena**, no solo las de sus sedes. Las rutinas no están atadas a una sede, y la KB les da "R" sin más detalle.
- **Rutinas del socio**: ni el entrenador ni el admin ni el superadmin las leen, como los ejercicios personales. Si un entrenador tiene que ver las rutinas de un socio, se decide con los entrenamientos compartidos (C-40).

### D4. Ejercicios de la rutina

`ejercicio_de_rutina` guarda:
- `rutina_id`, `ejercicio_id` y `orden`;
- `grupo_superserie`: entero ≥ 1 o null. El mismo valor dentro de una rutina forma una superserie o circuito (RN-RU-02);
- `series_objetivo`;
- `peso_objetivo_kg`, siempre en kg (regla 7);
- repeticiones: `reps_objetivo`, o el rango `reps_min` y `reps_max`. Si se carga una forma, la otra queda vacía, y `reps_min ≤ reps_max`;
- `duracion_objetivo_s`, `distancia_objetivo_m` y `descanso_s`;
- `notas`.

Todos los objetivos son opcionales (una rutina puede decir solo "Press de banca, 4 series"). La base **no** exige qué objetivos corresponden a cada tipo de ejercicio. El tipo de un ejercicio personal puede cambiar después, y eso dejaría inválidas rutinas viejas. Esa ayuda la da el formulario de C-13.

**Qué ejercicio se puede usar** (trigger, al insertar o al cambiar `ejercicio_id`):
- en rutinas de la plataforma, solo ejercicios globales;
- en rutinas del gimnasio y del entrenador, globales o del gimnasio de esa cadena. No personales: el socio asignado no podría verlos;
- en rutinas del socio, globales, del gimnasio de esa cadena o personales suyos en esa cadena;
- nunca un ejercicio borrado.

Si un ejercicio se borra después, sigue en la rutina (C-09 D2 lo prevé), y la app lo muestra como borrado.

**Borrado y orden**:
- Las filas de `ejercicio_de_rutina` se borran de verdad. Son parte de la rutina, y los entrenamientos de C-14 guardan su propia copia de lo que se hizo.
- El orden se muestra por `orden` y después `id`. No hay unique sobre `orden`, para que reordenar no choque entre updates.
- Si C-13 necesita guardar la lista entera de una sola vez, agrega ahí una RPC de guardado.

### D5. Límites (los mismos que usará la validación de C-13)

| Campo | Límite |
|---|---|
| `carpeta_rutina.nombre` | 1 a 60 caracteres, sin espacios en los extremos |
| `rutina.nombre` | 1 a 80, sin espacios en los extremos |
| `rutina.notas`, `ejercicio_de_rutina.notas` | hasta 2000 y 500 caracteres |
| `series_objetivo` | 1 a 20 |
| `reps_objetivo`, `reps_min`, `reps_max` | 1 a 999 |
| `peso_objetivo_kg` | 0 a 1000, dos decimales |
| `duracion_objetivo_s` | 1 a 86 400 |
| `distancia_objetivo_m` | 1 a 1 000 000 (numeric con dos decimales) |
| `descanso_s` | 0 a 3600 |
| ejercicios por rutina | hasta 50 (trigger) |

### D6. Carpetas

- `carpeta_rutina` guarda `gimnasio_id`, `usuario_id`, `nombre`, `orden`, `creado_en` y `actualizado_en`.
- Solo su dueño la ve y la edita, mientras sea socio activo de la cadena y la cadena esté activa.
- Se borra de verdad. Sus rutinas quedan sin carpeta (`on delete set null`): borrar una carpeta no borra rutinas.
- El nombre no es único, igual que en las rutinas.

### D7. Asignaciones

`asignacion_rutina` guarda `id`, `gimnasio_id`, `rutina_id`, `entrenador_id`, `socio_id`, `asignada_en`, `activa` y `desactivada_en`.

**Trigger de coherencia**:
- la rutina es del entrenador, no es plantilla, es de esa cadena y no está borrada;
- `entrenador_id` es su dueño.

**Unicidad**: una sola asignación activa por rutina y socio (unique parcial).

**Permisos**:
- **Crear**: el entrenador dueño, si `privado.es_entrenador_de(socio, cadena)` (sede compartida y consentimiento vigente) y la cadena está activa.
- **Desactivar**: el mismo entrenador. Se actualiza solo `activa`, y `desactivada_en` lo pone el trigger.
- **Borrar**: no se borran, quedan para el historial.
- **Ver**:
  - el socio ve sus asignaciones activas;
  - el entrenador ve las suyas;
  - el Jefe de Administradores y los administradores de sede ven las de la cadena.

**Si el socio retira `compartir_entrenador`**:
- el entrenador ya no puede crear asignaciones nuevas para él (RN-CO-03);
- las asignaciones existentes siguen y el socio sigue viendo esas rutinas. Son datos del entrenador que el socio recibió, no datos del socio.

**La RPC de asignar** (elegir socio y plantilla desde el panel) no entra. Llega con el panel del entrenador. C-12 deja la tabla y los permisos, y la asignación de ejemplo la carga el seed (IN-05).

### D8. Copiar a "Mis rutinas" (RN-RU-03, RN-RU-04)

`public.copiar_rutina(p_rutina uuid, p_gimnasio uuid) returns uuid`, `security definer`:

1. **Permiso**: exige que la persona sea socia activa de `p_gimnasio` y que la cadena esté activa.
2. **Qué se puede copiar**:
   - plantillas de la plataforma;
   - plantillas del gimnasio o del entrenador de esa cadena;
   - rutinas asignadas a la persona con una asignación activa;
   - sus propias rutinas en esa cadena, para duplicarlas.

   Cualquier otra rutina, o una borrada, da `RUTINA_INEXISTENTE`, sin revelar que existe.
3. **Resultado**: crea una rutina `socio` sin carpeta, con el mismo nombre y notas y `origen_rutina_id` apuntando al original. Copia los ejercicios en el mismo orden, con sus superseries y objetivos. Omite los ejercicios borrados.
4. **Devuelve** el id de la copia.

Editar la copia no toca el original, porque son filas distintas.

### D9. Clave estable para las rutinas de la plataforma

- `rutina.clave`: texto en kebab-case, único, solo para rutinas de la plataforma. Es el mismo patrón que `ejercicio.clave` (C-09 D10).
- El seed de desarrollo la usa. C-10, que ya carga la biblioteca global en producción, puede cargar también las plantillas generales sin duplicarlas.
- Se agrega a C-10 en `CHANGES.md`.

### D10. Seed de desarrollo

Todo ficticio y con textos propios (regla 12). Usa los 12 ejercicios globales y los del gimnasio que ya carga C-09.

| Qué | Dueño | Contenido |
|---|---|---|
| Plantillas generales | plataforma | "Torso/Pierna · Torso", "Torso/Pierna · Pierna", "Empuje/Tracción/Pierna · Empuje", "· Tracción", "· Pierna", "Cuerpo completo para principiantes" (con una superserie) |
| Plantilla del gimnasio | Cadena Norte | "Rutina de la casa" (con "Hip thrust en máquina de la casa") |
| Plantilla del entrenador | entrenador.centro | "Fuerza base 3 días" |
| Rutina asignada (IN-05) | entrenador.centro → socio.centro | "Plan de Santiago · Semana 1", con una asignación activa |
| Carpeta y rutina propia | socio.centro | carpeta "Lunes y jueves" con "Mi rutina de piernas" |

- El seed no agrega consentimientos: inserta la asignación de ejemplo directo, porque corre como superusuario.
- Así `120_consentimientos` no cambia. Los tests que necesitan el consentimiento lo dan dentro de la transacción.

### D11. Tests pgTAP

Tres archivos, con datos creados dentro de cada transacción:

- **`180_rutinas_datos`**:
  - checks de coherencia por dueño;
  - límites de D5;
  - repeticiones fijas contra rango;
  - carpeta de otro socio o de otra cadena;
  - tope de 50 ejercicios;
  - qué ejercicio se puede usar en cada tipo de rutina;
  - columnas no editables.
- **`190_rutinas_rls`**, cada tipo de dueño contra:
  - otro socio de la misma cadena;
  - un socio de otra cadena;
  - la socia de dos cadenas;
  - entrenador, admin, superadmin y anónimo;
  - un socio dado de baja;
  - la cadena suspendida.

  Incluye RN-RU-03: el socio asignado lee la rutina y sus ejercicios, pero no la edita, no le agrega ejercicios ni la borra.
- **`200_rutinas_copiar_asignar`**:
  - la copia de cada tipo de rutina visible;
  - la copia que omite ejercicios borrados;
  - editar la copia no cambia el original;
  - copiar algo no visible da `RUTINA_INEXISTENTE`;
  - asignar con y sin consentimiento, a un socio de otra sede y por otro entrenador;
  - desactivar la asignación;
  - el socio deja de ver la rutina desactivada;
  - unicidad de la asignación activa.

`001_rls_en_todas_las_tablas` ya cubre que las cuatro tablas tengan RLS activada y forzada.

### D12. Rutinas propias en los términos y condiciones

A pedido del usuario, los términos suman la sección "Rutinas que armás vos", en `packages/shared/src/legal/textos.ts`. Dice que:
- las rutinas que el socio crea, copia o modifica las decide él, y el gimnasio no las revisa;
- conviene elegir cargas acordes a su experiencia y consultar con un entrenador;
- tiene que parar si siente dolor;
- solo las rutinas asignadas por un entrenador las arma el gimnasio.

La versión pasa a `2026-12-provisorio-2`. La app ya vuelve a pedir la aceptación cuando cambia la versión (C-06). El texto sigue provisorio hasta que lo revise un abogado (C-49).
>
> **UI Mockups** — Decision: no (no UI). Este change no tiene pantallas.

## Risks / Trade-offs

- **Permisos por función en cada fila** (`puede_ver_rutina` busca la rutina por cada `ejercicio_de_rutina`): las listas son chicas (pocas rutinas, hasta 50 ejercicios). Hay índices por `rutina_id`, `gimnasio_id`, `usuario_id` y `(socio_id, activa)`.
- **Las rutinas para asignar las leen los admins de toda la cadena**, no por sede. Si hace falta, se restringe cuando llegue el panel.
- **La plantilla general del seed no llega a producción** hasta que C-10 la cargue (D9).
- **Si el entrenador se va de la cadena**, sus asignaciones siguen activas y el socio las sigue viendo. Ya no puede editarlas. Desactivarlas en masa o pasarlas a otro entrenador se decide con el panel (Fase 3).
- **Una plantilla del entrenador con `es_plantilla = true` no se puede asignar directo**: hay que asignar una rutina para asignar. Así el entrenador puede ajustar la rutina de un socio sin cambiar la plantilla que ve toda la cadena. La RPC del panel hará la copia.

## Migration Plan

1. Migración `supabase/migrations/20261207120000_rutinas.sql`: enum, tablas, índices, triggers, funciones de permisos, políticas, `grant` por columna y RPC.
2. Seed (D10) en `supabase/seed.sql`.
3. `pnpm db:reset` y `pnpm db:types`. Agregar `PROPIETARIOS_RUTINA` en `enums.ts` y extender `enums-db.test.ts`.
4. Tests pgTAP (TDD: primero los tests, después la migración), `pnpm test:db`, `pnpm test`, `pnpm lint` y `pnpm typecheck`.

**Rollback**: la migración solo agrega objetos. Revertirla es borrar las cuatro tablas, la RPC y el enum, sin tocar nada existente.
