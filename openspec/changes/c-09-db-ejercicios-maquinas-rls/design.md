# Design

> **Aprobación**: plan aprobado por el usuario el 2026-12-02 (D1 a D10). Sobre las máquinas (D8): se construyen las tablas, pero el módulo sigue opcional; si se usa o no se decide más adelante.
>
> **UI Mockups** — Decision: no (no UI). Este change no tiene pantallas.

## Context

- C-02 dejó el patrón de permisos: funciones `privado.*` (`es_superadmin`, `es_miembro`, `alcanza_sede`, `gimnasio_activo`), `security definer` con `search_path` vacío, y políticas RLS que las llaman. Las escrituras sensibles van por RPC y las simples por tabla con `grant` por columna.
- C-51 (DD-13): cada cadena tiene su propia app y sus propios datos personales (`perfil_cadena`). C-25 va a exportar y borrar datos **por cadena**.
- C-03 definió en `packages/shared/src/dominio/enums.ts` los ids de equipamiento, músculos y tipos de ejercicio, y `ejercicioPersonalizadoSchema` (nombre 1 a 80, secundarios sin repetir y sin el primario).
- `gimnasio.modulo_qr_maquinas` ya existe (C-02), en `false` por defecto.

## Goals / Non-Goals

**Goals:**
- Tablas, enums, índices y RLS de ejercicios y máquinas, con las mismas reglas que `packages/shared`.
- Búsqueda sin acentos y con filtros lista para que C-11 la consuma.
- Base preparada para el importador de C-10 (clave estable) y para rutinas y entrenamientos (C-12, C-14).

**Non-Goals:**
- Pantallas de biblioteca o panel (C-11, C-38).
- Carga de la biblioteca de 300 ejercicios (C-10).
- Escaneo de QR y "último registro en cada ejercicio" (RN-EJ-08, C-38: necesita entrenamientos).
- Lectura de ejercicios personales de un socio por su entrenador (se decide en C-14/C-40, cuando existan entrenamientos compartidos).

## Decisions

### D1. Una sola tabla `ejercicio` con `ambito` y check de coherencia

| ámbito | `gimnasio_id` | `usuario_id` |
|---|---|---|
| `global` | null | null |
| `gimnasio` | obligatorio | null |
| `personal` | obligatorio | obligatorio |

Rutinas y series apuntan a un solo `ejercicio_id`, sin importar el ámbito. *Alternativa descartada*: tres tablas; obligaría a FK polimórficas en C-12 y C-14.

### D2. El ejercicio personal pertenece también a una cadena

El personal lleva `gimnasio_id` (la cadena de la app donde se creó). Así respeta DD-13 (el socio de dos cadenas tiene bibliotecas personales separadas), la cadena suspendida lo deja en solo lectura igual que el resto, y C-25 lo borra junto con los demás datos de esa cadena. Crear uno exige ser miembro activo de la cadena. *Alternativa descartada*: personal global de la persona; mezcla datos entre las apps de dos gimnasios.

### D3. Quién escribe

- **global**: solo superadmin (además, el importador de C-10 corre con service role en servidor).
- **del gimnasio**: `jefe_admin` y `admin_sede` de esa cadena (la matriz RBAC dice "Admin: CRUD"; el ejercicio es de la cadena, no de una sede). El superadmin lo lee.
- **personal**: solo su dueño. Nadie más lo lee (ni admins ni superadmin).
- Siempre con la cadena activa (cadena suspendida = solo lectura, como en C-02).

Escritura directa por tabla con RLS y `grant` por columna (`ambito`, `gimnasio_id` y `usuario_id` no se pueden cambiar después de crear). Sin `delete`: se borra con `borrado_en` (borrado lógico, para no romper rutinas e historiales que lo usan). El duplicado va por RPC (D6).

### D4. Enums de la base iguales a `packages/shared`

Tipos `equipamiento`, `musculo` y `tipo_ejercicio` con los mismos ids. `musculos_secundarios musculo[]` con check: sin repetidos y sin el primario. Nombre con check de 1 a 80 caracteres sin espacios en los extremos. Un test de Vitest compara los tipos generados de la base con las constantes de `enums.ts`, para que no se desalineen.

### D5. Búsqueda sin acentos con `pg_trgm` + `unaccent`

- Extensiones en el esquema `extensions`.
- `privado.normalizar(text)`: `lower(unaccent(...))` envuelto como `immutable` (unaccent no lo es) para poder indexarlo.
- Índice GIN trigram sobre `privado.normalizar(nombre)` e índice B-tree `(equipamiento, musculo_primario)`.
- RPC `buscar_ejercicios(p_gimnasio, p_texto, p_equipamientos[], p_musculos[], p_limite, p_desde)`: `security invoker` (la RLS decide qué se ve), excluye borrados y acepta un nombre si contiene el texto completo o si **cada palabra** buscada está en el nombre o se le parece (`word_similarity` ≥ 0,6, para errores de tipeo como "martilo"). Ordena por coincidencia al inicio, coincidencia en el medio, similitud y nombre. Se eligió "por palabra" porque la similitud de la frase entera castigaba demasiado un solo error (0,48 para "zeta martilo"). Devuelve los globales, los de la cadena indicada y los personales de esa cadena. El músculo filtra por primario o secundario.
- Unicidad: no puede haber dos ejercicios activos con el mismo nombre normalizado en el mismo ámbito y dueño (global; una cadena; una persona en una cadena).

### D6. Duplicar por RPC

`duplicar_ejercicio(p_ejercicio, p_gimnasio)`: copia un ejercicio visible como **personal** del usuario actual en esa cadena, con `duplicado_de` apuntando al original. Si el nombre choca, agrega " (copia)", " (copia 2)", etc. Así el socio no tiene que poder insertar `duplicado_de` a mano a un ejercicio que no ve.

### D7. "Recientes" pasa a C-14

Los recientes son los ejercicios que la persona usó en sus últimos entrenamientos, y esas tablas llegan en C-14. Una RPC de recientes ahora devolvería siempre vacío. Se agrega en C-14 y se actualiza `CHANGES.md` (C-11 la consume cuando exista; hasta entonces la sección se muestra vacía).

### D8. Máquinas por sede, condicionadas al módulo

- `maquina`: `gimnasio_id`, `sede_id` (FK compuesta a `sede (id, gimnasio_id)`, como en C-02), `nombre`, `foto_path`, `ubicacion`, `codigo_qr` (único, generado en la base con bytes aleatorios, no editable), borrado lógico.
- Leen: los miembros activos de la cadena y el superadmin. Escriben: `jefe_admin` (todas las sedes) y `admin_sede` (sus sedes), con la cadena activa **y** `modulo_qr_maquinas = true`. Con el módulo apagado nadie de la cadena carga máquinas (las existentes quedan, pero el panel y la app no las muestran: RN-EJ-09).
- `maquina_ejercicio (maquina_id, ejercicio_id)`: solo ejercicios globales o de la misma cadena, nunca personales (trigger). Mismos permisos que la máquina.
- `privado.nuevo_codigo_qr()` reusa el patrón de `nuevo_codigo_invitacion` (C-02).

### D9. Media en Storage, después

`media_path` y `foto_path` son rutas de texto, vacías por ahora (PA-04 sigue abierta). El bucket privado para la imagen del ejercicio personal se crea en C-11, junto con la subida.

### D10. Clave estable para la biblioteca global

`clave text` opcional, única entre los globales (`ejercicio_clave_global_uk ... where ambito = 'global'`), formato kebab-case. C-10 hace upsert por esa clave. Los de gimnasio y personales no la usan.

## Risks / Trade-offs

- [El índice trigram depende de un wrapper `immutable` sobre `unaccent`] → el wrapper fija el diccionario (`'extensions.unaccent'`) para que el resultado no cambie según el `search_path`.
- [La búsqueda con RLS puede ser lenta con muchos ejercicios] → la RLS de lectura usa funciones `stable` envueltas en `select` (se evalúan una vez) y el filtro por cadena va explícito en la RPC; con 300 globales más los de la cadena alcanza. Se mide con `explain` en los tests si hace falta.
- [El entrenador no ve los ejercicios personales del socio] → en C-40 el entrenador va a leer entrenamientos con ejercicios personales; ahí se agrega la lectura condicionada al consentimiento (fuera de este change).
- [Borrado lógico deja nombres "ocupados"] → la unicidad es solo entre los no borrados.

## Migration Plan

Migración aditiva (`supabase/migrations/20261205120000_ejercicios_y_maquinas.sql`): no toca tablas existentes. Rollback: `pnpm db:reset` en local; en producción todavía no hay datos.
