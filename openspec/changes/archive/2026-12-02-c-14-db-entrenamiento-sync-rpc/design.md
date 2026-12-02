# Design

## Context

- El entrenamiento es el único módulo offline de la app (DD-04). En el teléfono, la sesión vive en SQLite y cada cambio entra en una outbox (C-15). Cuando hay red, la outbox llama a una RPC con el entrenamiento completo (Flujo 2, pasos 6 y 7).
- Los datos del socio son por cadena (DD-13), como las rutinas de C-12.
- Hay helpers que se reusan:
  - `privado.exigir(cond, código)` y `privado.exigir_cadena_activa(gimnasio)`;
  - `privado.es_miembro(gimnasio, roles)` y `privado.usuario_actual()`;
  - `privado.es_entrenador_de(socio, gimnasio)`, que ya exige el consentimiento `compartir_entrenador` vigente y la misma sede;
  - `privado.puede_ver_ejercicio(...)` (C-09) y las reglas de qué ejercicio puede usar el socio (C-12, `validar_ejercicio_de_rutina`).
- `packages/shared` ya tiene `kilosEfectivos`, `volumenSerie`, `volumenEntrenamiento`, `estimar1RM` (Epley, máximo 12 repeticiones) y `CAMPOS_POR_TIPO_EJERCICIO` (C-03).
- Todavía no existen las medidas corporales (llegan con el progreso), así que el servidor no conoce el peso corporal del socio.

## Goals / Non-Goals

**Goals**
- Guardar entrenamientos, ejercicios y series con datos válidos según el tipo de ejercicio.
- Una RPC de sincronización idempotente, que nunca pierda series y resuelva conflictos por versión.
- Volumen y récords calculados por el servidor.
- Permisos por rol con aislamiento entre cadenas, probados con pgTAP.

**Non-Goals**
- La outbox, SQLite y la pantalla de la sesión (C-15 y C-16).
- Historial, gráficos y exportación (C-17 en adelante).
- Métricas agregadas para el panel del gimnasio (Fase 3).
- Comentarios desde la app del entrenador (la tabla y los permisos quedan; la pantalla llega con el panel).

## Decisions

### D1. Tablas y columnas

Una migración nueva, `supabase/migrations/20261209120000_entrenamientos.sql`.

- **`entrenamiento`**:
  - `id` uuid generado en el teléfono (sin default);
  - `usuario_id`, `gimnasio_id` (cadena de la app), `sede_id` (nullable), `rutina_id` (nullable: entreno vacío; sin foreign key estricta a una rutina viva, ver abajo);
  - `dispositivo_id` text (1 a 100 caracteres): identificador de la instalación, para D8;
  - `titulo` (1 a 120), `notas` (hasta 2000), `foto_path` (nullable);
  - `inicio`, `fin` (nullable mientras está en curso), `duracion_s` (calculada por el servidor como `fin − inicio`);
  - `peso_corporal_kg` (nullable, ver D6);
  - `volumen_kg`, `series_total` (calculados por el servidor);
  - `visible_entrenador` bool, default false (RN-EN-10);
  - `version` integer > 0, `creado_en`, `actualizado_en`, `borrado_en`.
  - Índice `(usuario_id, gimnasio_id, inicio desc)`.
  - `rutina_id` referencia `rutina` con `on delete set null`; borrar una rutina (lógicamente) no toca el historial.
- **`ejercicio_de_entrenamiento`**: `id` uuid del teléfono, `entrenamiento_id`, `ejercicio_id`, `orden` (1..n, único por entrenamiento), `grupo_superserie` (nullable), `nota` (hasta 500), `descanso_s` (0 a 3600).
- **`serie_registrada`**:
  - `id` uuid del teléfono, `ejercicio_entrenamiento_id`, `numero` (1..n);
  - `tipo_serie` (enum existente en `enums.ts`, se crea en la base);
  - `peso_kg` (0 a 1000), `reps` (0 a 1000), `duracion_s` (0 a 86400), `distancia_m` (0 a 1.000.000);
  - `rpe` (1 a 10, en pasos de 0,5) o `rir` (0 a 10), nunca los dos (SU-07);
  - `completada` bool, `completada_en` (obligatoria si está completada);
  - `borrada_en` (marca de borrado, D4).
- **`record_personal`**: `usuario_id`, `gimnasio_id`, `ejercicio_id`, `tipo_record`, `valor`, `serie_id`, `entrenamiento_id`, `logrado_en`. Único por `(usuario_id, gimnasio_id, ejercicio_id, tipo_record)`: se guarda el mejor (D7).
- **`comentario`**: `id`, `entrenamiento_id`, `autor_id`, `texto` (1 a 1000), `creado_en`, `actualizado_en`.
- Todas con RLS activada y forzada.

### D2. Campos de la serie según el tipo de ejercicio (RN-EJ-03)

La RPC valida con la misma tabla que `CAMPOS_POR_TIPO_EJERCICIO`. Por ejemplo, `peso_reps` admite peso y repeticiones, y `duracion` solo duración. Un campo que no corresponde se rechaza con `CAMPO_NO_PERMITIDO`, aunque venga en 0.

En la base, la tabla vive en una función `privado.campos_de_tipo(tipo)`. Un test de Vitest compara esa lista con la de `enums.ts` leyendo la migración, como ya se hace con los enums.

### D3. Pedido de sincronización

`public.sync_entrenamiento(p_entrenamiento jsonb) returns jsonb`, solo `authenticated`. Es `security definer`, como `copiar_rutina` (C-12): las tablas no se escriben directo, y la función exige sesión, ser socio activo de la cadena y ser el dueño del entrenamiento. El pedido trae el entrenamiento completo:

```json
{
  "id": "…", "gimnasioId": "…", "version": 3, "dispositivoId": "…",
  "rutinaId": null, "sedeId": null, "titulo": "Torso", "notas": null,
  "inicio": "…", "fin": "…", "pesoCorporalKg": 78.5, "visibleEntrenador": false,
  "fotoPath": null, "borrado": false,
  "ejercicios": [
    { "id": "…", "ejercicioId": "…", "orden": 1, "grupoSuperserie": null, "nota": null, "descansoS": 90,
      "series": [ { "id": "…", "numero": 1, "tipoSerie": "normal", "pesoKg": 60, "reps": 8,
                    "rpe": null, "rir": null, "completada": true, "completadaEn": "…", "borrada": false } ] }
  ]
}
```

- El esquema Zod `entrenamientoSyncSchema` vive en `packages/shared`; lo usa C-15 para armar el pedido. Cada ejercicio del esquema lleva además `tipoEjercicio`, para validar los campos de las series en el teléfono; la RPC lo ignora y usa el tipo guardado. La RPC vuelve a validar todo: no confía en el teléfono.
- Errores (P0001): `DATOS_INVALIDOS`, `CAMPO_NO_PERMITIDO`, `EJERCICIO_NO_PERMITIDO`, `SIN_PERMISO`, `CADENA_SUSPENDIDA`, `SESION_EN_CURSO`, `ENTRENAMIENTO_AJENO`.
- Límites: hasta 50 ejercicios y 50 series por ejercicio.
- Devuelve el estado final con la forma del pedido, más `volumenKg`, `seriesTotal`, `duracionS`, `aplicado` (si esta versión cambió algo) y `recordsNuevos` (los récords cuyo dueño es una serie de este entrenamiento).

### D4. Versiones y fusión de series (SU-04)

Con el entrenamiento guardado en versión `v` y un pedido con versión `p`:

- **No existe**: se crea con todo lo que trae.
- **`p > v`**: gana el pedido.
  - Se reemplazan los datos del entrenamiento y la lista de ejercicios (los que no vienen se borran, con sus series).
  - Las series se fusionan por UUID: las del pedido se insertan o actualizan; una serie con `borrada: true` queda con `borrada_en` y no se cuenta.
  - Una serie guardada que el pedido no trae, en un ejercicio que sigue, se conserva (pudo venir de otro reintento).
- **`p = v`**: reintento. No cambia nada (`aplicado: false`) y devuelve el estado guardado.
- **`p < v`**: el pedido es viejo. No cambia los datos del entrenamiento, pero suma las series nuevas que no existían, salvo que estén marcadas como borradas en la base. Así nunca se pierde una serie (RN-EN-01).

Un entrenamiento de otro socio con el mismo UUID se rechaza con `ENTRENAMIENTO_AJENO`. La fila del entrenamiento se bloquea (`for update`) para que dos pedidos simultáneos no se pisen.

El borrado (`borrado: true`, con versión mayor) marca `borrado_en`. Un entrenamiento borrado no vuelve con una versión menor o igual.

### D5. Quién ve y escribe cada cosa (IN-02)

- **Socio**: lee sus entrenamientos, ejercicios, series, récords y los comentarios sobre sus entrenamientos. No escribe en las tablas: todo pasa por `sync_entrenamiento`. Las tablas no tienen permisos de insert, update ni delete para `authenticated`; escribe solo la RPC (`security definer`).
- **Entrenador**: lee un entrenamiento (y sus ejercicios, series y comentarios) solo si `visible_entrenador` es verdadero, no está borrado y `privado.es_entrenador_de(socio, cadena)` se cumple. Escribe comentarios en esos entrenamientos y edita o borra los suyos. No lee récords (los ve dentro del entrenamiento, en C-40 se revisa).
- **Ejercicios personales**: una política de select nueva en `ejercicio` (`ejercicio_select_entrenamiento_compartido`, con `privado.entrenador_ve_ejercicio`) suma el caso del entrenador que puede ver un entrenamiento que usa ese ejercicio. Las políticas de select se combinan con "o", así que `privado.puede_ver_ejercicio` (C-09) no cambia.
- **Admin de sede, jefe y superadmin**: no leen filas. Las métricas agregadas llegan por RPC en Fase 3 (regla dura 4 para nutrición; acá aplica el mismo criterio).
- **Cadena suspendida**: se lee; solo se sincroniza lo que empezó antes de la suspensión, y no se comenta (`CADENA_SUSPENDIDA`, D9).

### D6. Cálculos del servidor y la regla dura 6 — decidido: opción 1 (usuario, 2026-12-02)

El servidor tiene que recalcular volumen, 1RM y récords (RN-PR-02, Flujo 2 paso 7), pero esos cálculos viven en `packages/shared` (regla dura 6). Una RPC en SQL no puede importar TypeScript. Opciones:

1. **Recomendada — copia en SQL con tests de paridad.**
   - Tres funciones chicas en SQL: kilos efectivos, volumen de una serie y Epley. El resto (sumas y máximos) es SQL común.
   - Un archivo de casos, `packages/shared/src/entrenamiento/casos-paridad.json`, con entradas y resultados esperados.
   - Vitest prueba `packages/shared` contra ese archivo.
   - Un script genera `supabase/tests/225_paridad_calculos.test.sql` desde el mismo archivo, y un test de Vitest falla si el generado quedó viejo.
   - Si alguien cambia una fórmula en un lado y no en el otro, los tests fallan.
   - Requiere una excepción explícita a la regla dura 6, anotada en `CLAUDE.md`.
2. **Edge Function en Deno** que importa `packages/shared` y guarda con la service role. No duplica fórmulas, pero suma una función con arranque en frío en el camino de cada sincronización, saca la lógica de la transacción de la base y complica los tests.
3. **El servidor confía en los números del teléfono** y solo valida rangos. Va contra RN-PR-02 y deja récords falsificables.

**Peso corporal** (aprobado por el usuario, 2026-12-02): las medidas corporales no existen todavía. El teléfono manda `pesoCorporalKg` (el último peso que conoce o null) y queda guardado en el entrenamiento. Sin peso, las series de peso corporal no suman volumen, como ya define RN-EN-07. Cuando existan las medidas, el servidor puede usar las suyas.

### D7. Récords (RN-PR-01, RN-PR-02) — decidido: se suma `mayor_duracion` (usuario, 2026-12-02)

- Se calculan sobre series completadas que no son de calentamiento, de entrenamientos no borrados del socio en la cadena.
- Tipos por tipo de ejercicio:
  - con kilos (`peso_reps`, `peso_corporal_lastre`, `peso_corporal_asistido`): mayor peso (kilos efectivos), mejor 1RM estimado, mayor volumen en una serie y más repeticiones;
  - `reps_peso_corporal`: más repeticiones, y mayor volumen en una serie si hay peso corporal;
  - `duracion`: mayor duración;
  - `duracion_peso`: mayor peso y mayor duración;
  - `distancia_duracion`: mayor distancia;
  - `peso_distancia`: mayor peso y mayor distancia.
- **`mayor_duracion` no está en la KB** (que tiene `menor_tiempo`). Para una plancha, más tiempo es mejor, así que lo sumo al enum. `menor_tiempo` queda en el enum pero sin calcular en Fase 1: comparar tiempos solo tiene sentido para la misma distancia.
- Se guarda solo el mejor por ejercicio y tipo, con la serie y la fecha. Ante empate gana el más antiguo.
- Después de cada sincronización que cambia algo, se recalculan los récords de los ejercicios tocados, sobre todo el historial. Así un entrenamiento borrado o corregido no deja récords fantasma.

### D8. Una sesión en curso por dispositivo (RN-EN-11)

Índice único parcial `(usuario_id, dispositivo_id) where fin is null and borrado_en is null`. Sincronizar una segunda sesión abierta en el mismo dispositivo da `SESION_EN_CURSO`. En otro dispositivo se permite.

### D9. Cadena suspendida — decidido: se acepta lo entrenado antes de la suspensión (usuario, 2026-12-02)

- Con la cadena suspendida se sincroniza un entrenamiento (crearlo, corregirlo o borrarlo) solo si su `inicio` es anterior al momento de la suspensión. Si empezó después, se rechaza con `CADENA_SUSPENDIDA` y el teléfono lo conserva como pendiente hasta que la cadena vuelva (C-15). Así el socio no pierde lo que entrenó con el gimnasio activo y la suspensión rige hacia adelante (SU-05).
- **Momento de la suspensión**: hoy `gimnasio` solo tiene `estado`. Se suma la columna `gimnasio.suspendida_en timestamptz` (nullable) y un trigger que la completa con `now()` cuando `estado` pasa a `suspendido` y la vacía cuando sale de ese estado. Un check asegura que `(estado = 'suspendido') = (suspendida_en is not null)`. Las cadenas ya suspendidas al migrar quedan con `suspendida_en = now()`. No cambia `admin_plataforma_cambiar_estado_cadena` ni las políticas de tenencia.
- Una cadena dada de **baja** rechaza toda sincronización.
- Comentar se rechaza siempre con la cadena suspendida.
- **Límite conocido**: el `inicio` lo manda el teléfono, así que un socio podría adelantar la fecha para subir un entrenamiento nuevo. El daño es acotado (solo afecta su propio historial en una cadena suspendida) y se acepta.

### D10. Fotos del entrenamiento

Bucket privado `fotos-entreno`, hasta 5 MB, JPEG, PNG o WebP. Ruta `{usuario_id}/{entrenamiento_id}/{archivo}`. Solo el socio sube, lee y borra las suyas. El entrenador no las ve en Fase 1: es la decisión más conservadora y se puede abrir después.

### D11. Ejercicios recientes

`public.ejercicios_recientes(p_gimnasio uuid, p_limite int default 10)`, security invoker. Devuelve los ejercicios que el socio usó en sus entrenamientos no borrados de esa cadena, del más reciente al más viejo, sin repetir y solo si todavía puede verlos. La biblioteca de C-11 los consume después, en otro change.

### D12. Seed y tests

- **Seed** (datos ficticios): dos entrenamientos terminados del socio Santiago en Cadena Norte, uno con `visible_entrenador`, con series de calentamiento y normales y un récord resultante.
- **pgTAP**:
  - `220_entrenamientos_datos`: checks, campos por tipo, RPE y RIR, límites;
  - `225_paridad_calculos`: generado (D6);
  - `230_sync_entrenamiento`: crear, reintento idempotente, versión mayor, versión menor que suma series, series borradas que no reviven, entrenamiento ajeno, sesión en curso, borrado;
  - `240_entrenamientos_permisos`: socio, entrenador con y sin consentimiento o visibilidad, otra cadena, admin, anónimo, cadena suspendida, comentarios, ejercicio personal compartido;
  - `250_records`: cálculo por tipo, empate, recálculo al borrar o corregir;
  - `260_fotos_entreno` y `270_ejercicios_recientes`.

## Risks / Trade-offs

- **Fórmulas en dos lugares** (D6): mitigado con los casos de paridad compartidos y la excepción aprobada a la regla dura 6.
- **Fecha de inicio del teléfono con la cadena suspendida** (D9): se puede adelantar; el daño queda en el historial del propio socio.
- **El pedido trae el entrenamiento completo**: con 50 ejercicios y 50 series por ejercicio es grande, pero sigue siendo un solo pedido por entrenamiento.
- **Recalcular récords sobre todo el historial** del ejercicio en cada sincronización: con el índice por socio y ejercicio es barato; si el historial crece mucho, se recalcula incremental.
- **El peso corporal viene del teléfono** (D6): afecta solo el volumen de ejercicios de peso corporal.

## Migration Plan

- Migración nueva. En lo existente se suma una política de select en `ejercicio` (D5) y `gimnasio.suspendida_en` con su trigger y check (D9).
- Rollback: borrar las tablas, los enums, las funciones nuevas, el bucket vacío, la columna `suspendida_en` y su trigger, y la política `ejercicio_select_entrenamiento_compartido`.

## UI Mockups

- Decision: no (no UI) — 2026-12-02
