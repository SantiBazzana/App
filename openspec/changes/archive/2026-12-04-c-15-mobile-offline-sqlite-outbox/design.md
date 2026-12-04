# Design

## Context

C-14 dejó en la base:
- las tablas `entrenamiento`, `ejercicio_de_entrenamiento` y `serie_registrada`;
- la RPC `sync_entrenamiento(jsonb)`:
  - recibe el entrenamiento completo con UUID del teléfono y `version`;
  - gana la versión mayor, y reintentar la misma versión no cambia nada;
  - devuelve el estado final y los `recordsNuevos`;
- el bucket privado `fotos-entreno` con rutas `{usuario_id}/{entrenamiento_id}/{archivo}`;
- el esquema `entrenamientoSyncSchema` en `packages/shared`.

La app móvil (Expo ~58, React 19, TanStack Query) no tiene almacenamiento local estructurado. Hoy usa AsyncStorage para preferencias y SecureStore para la sesión de Supabase, y las rutinas (C-13) se leen siempre de la red; sin conexión muestran "Sin conexión" con "Reintentar".

Flujo 2:
1. la sesión se crea en SQLite;
2. "Anterior" sale de una caché local;
3. cada cambio se guarda en el momento;
4. al terminar, el sincronizador manda el entrenamiento completo;
5. la foto se sube aparte;
6. si la app se cierra, al abrirla se ofrece retomar;
7. "Descartar" borra el entrenamiento del teléfono y no lo manda nunca.

## Goals / Non-Goals

**Goals**
- Ninguna serie registrada se pierde: ni por un cierre forzado, ni por falta de red, ni por un rechazo del servidor (RN-EN-01).
- Reintentar nunca duplica un entrenamiento.
- La sesión funciona completa en modo avión, con rutina o vacía.
- Una API de TypeScript clara para que C-16 arme la pantalla sin tocar SQL.

**Non-Goals**
- Pantallas y textos de la sesión, del aviso de retomar y de los pendientes (C-16 y C-17).
- Editar entrenamientos viejos desde el historial: la capa lo soporta (sube la versión y vuelve a la cola), pero la pantalla llega con C-18.
- Offline de nutrición, rutinas editables sin red y creación de ejercicios personales sin red.

## Decisions

### D1. Estructura de `src/offline/`

```
src/offline/
  base/
    base-local.ts          interfaz BaseLocal: ejecutar, consultar, primero, transaccion
    base-local.native.ts   expo-sqlite (openDatabaseAsync, WAL, foreign_keys on)
    base-local.web.ts      ver D2
    migraciones.ts         lista ordenada de pasos SQL; PRAGMA user_version
  dispositivo.ts           id del dispositivo (D4)
  sesion-local.ts          repositorio de la sesión (D5)
  armar-pedido.ts          filas locales → EntrenamientoSync (Zod)
  outbox.ts                cola (D6)
  sincronizador.ts         proceso de la cola, backoff y respuesta (D7, D8)
  red.ts                   estado de la red y disparadores (D9)
  foto.ts                  copia y subida diferida (D10)
  cache-anterior.ts        "Anterior" (D11)
  cache-catalogo.ts        rutinas y ejercicios (D12)
  pruebas/                 BaseLocal con sql.js y servidor falso para los tests
```

`src/estado/offline.tsx` es un proveedor de React. Abre la base, corre las migraciones, arranca el sincronizador cuando hay sesión y cadena activa, y expone estos hooks:
- `useSesionEnCurso()`;
- `useEstadoSincronizacion()`: pendientes, rechazados y si está sincronizando;
- `useAnterior(ejercicioId)`;
- `useCatalogoSinConexion()`.

La lógica vive en funciones puras sobre `BaseLocal`, testeables sin React. El SQL queda encerrado en `src/offline/`.

### D2. Web — decidido: opción A (usuario, 2026-12-03)

`expo-sqlite` en web necesita cabeceras COOP/COEP y está en alfa. La app se exporta a web solo para desarrollo y demos: el socio usa iOS y Android.

- **Opción A (recomendada).** En web, `base-local.web.ts` usa `sql.js` (SQLite compilado a wasm, el mismo motor y el mismo SQL) en memoria. La sesión funciona mientras la pestaña está abierta, pero se pierde al recargar. En web no se promete offline.
- Opción B. `expo-sqlite` en web con las cabeceras COOP/COEP configuradas en Metro y en el hosting. Es más fiel, pero suma configuración frágil para una plataforma que no es objetivo.
- Opción C. `sql.js` con la base persistida en IndexedDB después de cada escritura. Sobrevive a recargas, pero es más código, y no aporta nada al producto.

### D3. Esquema local

Tablas de SQLite. Los nombres siguen la base, y las fechas se guardan como texto ISO 8601 en UTC. Todas llevan `usuario_id` y `gimnasio_id`, y toda consulta filtra por el socio y la cadena activos.

- `entrenamiento_local`:
  - `id` (pk), `usuario_id`, `gimnasio_id`, `dispositivo_id`, `rutina_id`, `sede_id`;
  - `titulo`, `notas`, `inicio`, `fin`, `peso_corporal_kg`, `visible_entrenador`;
  - `foto_local`, `foto_path`;
  - `version`, `version_enviada`, `version_sincronizada`, `borrado` (`version_enviada` es la última versión que salió hacia el servidor: un cambio local sube `version` si ya no es mayor que ella, así un cambio hecho mientras el pedido está en vuelo no se pierde contra la regla "la misma versión no cambia nada" de C-14);
  - `estado`: `en_curso` | `pendiente` | `sincronizado` | `rechazado`;
  - `error_codigo`, `records_nuevos` (JSON), `actualizado_en`.
  - Índice único parcial `(usuario_id, gimnasio_id) where estado = 'en_curso'` (RN-EN-11 en el teléfono).
- `ejercicio_local`:
  - `id` (pk), `entrenamiento_id` (fk on delete cascade), `ejercicio_id`, `tipo_ejercicio`;
  - `orden`, `grupo_superserie`, `nota`, `descanso_s`.
- `serie_local`:
  - `id` (pk), `ejercicio_local_id` (fk cascade), `numero`, `tipo_serie`;
  - `peso_kg`, `reps`, `duracion_s`, `distancia_m`, `rpe`, `rir`;
  - `completada`, `completada_en`, `borrada`.
  - Las series quitadas después de sincronizar quedan con `borrada = 1` (tombstone), para que el servidor las borre (SU-04). Antes de la primera sincronización se borran de verdad.
- `outbox`:
  - `entrenamiento_id` (pk), `version`, `intentos`, `proximo_intento`, `ultimo_error`, `creado_en`.
- `foto_pendiente`:
  - `entrenamiento_id` (pk), `archivo_local`, `intentos`, `proximo_intento`.
- `anterior_por_ejercicio`:
  - `usuario_id`, `gimnasio_id`, `ejercicio_id` (pk compuesta);
  - `entrenamiento_id`, `inicio`, `series` (JSON con número, tipo, peso, reps, duración, distancia, RPE y RIR).
- `cache_catalogo`:
  - `usuario_id`, `gimnasio_id`, `tipo` (`rutina` | `ejercicio`), `id` (pk compuesta);
  - `datos` (JSON validado con Zod al leer), `actualizado_en`.

Unidades canónicas: kg, segundos y metros (regla dura 7). Las libras siguen siendo solo de presentación.

Las migraciones son una lista de pasos que corre al abrir la base, dentro de una transacción, con `PRAGMA user_version`. No hay `down`: un paso nuevo siempre se agrega al final.

### D4. Dispositivo

`dispositivoId` es un UUID (`expo-crypto`) que se crea la primera vez y se guarda en SecureStore (`app.dispositivo_id`). Sobrevive a cerrar sesión: identifica al teléfono, no al socio.

### D5. Sesión local

`sesion-local.ts` expone:
- `empezar({ rutina? })`: crea el entrenamiento `en_curso`, con los ejercicios y las series de la rutina (precargadas como en D11);
- `agregarEjercicio`, `quitarEjercicio`, `reordenar`, `agruparSuperserie`, `notaDeEjercicio`;
- `agregarSerie`, `editarSerie`, `marcarSerie` y `quitarSerie`;
- `terminar({ titulo, notas, visibleEntrenador, foto? })`, `descartar()` y `editarTerminado(...)`.

Reglas:
- Cada operación es una transacción. Cuando la promesa termina, el cambio ya está escrito en disco: así un cierre forzado nunca pierde lo último que se confirmó.
- Los valores se validan con los esquemas Zod de `packages/shared` antes de escribir. Un valor inválido no se guarda.
- `empezar` con una sesión en curso falla con `SESION_EN_CURSO`. C-16 ofrece retomarla o descartarla.
- `descartar` borra el entrenamiento y todo lo que cuelga de él, y nunca entra a la cola (RN-EN-08).
- `terminar`:
  - pone `fin`, pasa el entrenamiento a `pendiente` y lo encola (D6);
  - actualiza "Anterior" en el teléfono (D11);
  - el título por defecto es el nombre de la rutina, o "Entrenamiento" si se empezó vacío.
- El peso corporal se toma del perfil si está cargado. Si no, va vacío, y el servidor usa el que tenga (D6 de C-14).
- La hora es la del teléfono. El servidor no corrige relojes.

### D6. Cuándo se sincroniza — decidido: opción A (usuario, 2026-12-03)

- **Opción A (recomendada).** Solo se encolan entrenamientos terminados, y las ediciones y borrados posteriores. Mientras la sesión está en curso vive solo en el teléfono. Así:
  - "Descartar" es puramente local, como pide RN-EN-08 y el Flujo 2 ("se borra local y nunca se sincroniza");
  - no se manda una versión por cada serie marcada.
  - Riesgo: si se pierde el teléfono en medio de la sesión, se pierde esa sesión.
- Opción B. También se sincroniza la sesión en curso, cada N cambios o cada X segundos, como copia de seguridad. Descartar tendría que mandar un borrado, y el servidor conservaría el entrenamiento borrado (borrado lógico). Esto contradice el "nunca se sincroniza" de RN-EN-08.

Con A, la cola guarda una fila por entrenamiento: la última versión que hay que mandar (las versiones se fusionan). La versión empieza en 1 al terminar. Cualquier cambio posterior sobre un entrenamiento sincronizado sube la versión en 1 y lo vuelve a encolar. Un cambio sobre uno que todavía está pendiente no sube la versión.

### D7. Sincronizador

- **Un solo proceso a la vez**: una bandera en memoria evita dos procesos en paralelo dentro de la app.
- **Orden de proceso**: toma de la cola las filas con `proximo_intento <= ahora`, de la más vieja a la más nueva. Para cada una:
  - arma el pedido desde las filas locales;
  - lo valida con `entrenamientoSyncSchema`;
  - llama a `supabase.rpc("sync_entrenamiento", ...)`.
- **Respuesta OK**, en una transacción:
  - guarda `version_sincronizada` y `records_nuevos`;
  - si mientras tanto no hubo cambios locales (la versión local sigue igual a la mandada), borra la fila de la cola y deja el entrenamiento `sincronizado`; si los hubo, deja la fila para la versión nueva;
  - si el servidor tiene una versión mayor (se editó en otro dispositivo, SU-04), reemplaza el entrenamiento local con lo que devolvió el servidor.
- **Errores transitorios** (sin red, timeout, 5xx, sesión vencida, `fetch` fallido): suben `intentos` y calculan `proximo_intento` con backoff exponencial: `min(5 s × 2^intentos, 15 min)`, con un ±20 % de variación al azar. No hay límite de intentos: un entrenamiento pendiente nunca se abandona.
- **Errores definitivos** (`DATOS_INVALIDOS`, `CAMPO_NO_PERMITIDO`, `EJERCICIO_NO_PERMITIDO`, `ENTRENAMIENTO_AJENO`, `SESION_EN_CURSO`, `CADENA_SUSPENDIDA`):
  - el entrenamiento pasa a `rechazado` con el código, sale de la cola y no se reintenta solo;
  - sus datos quedan en el teléfono;
  - una función `reintentar(id)` lo vuelve a encolar (para C-16 y C-18).
  - Excepción: `CADENA_SUSPENDIDA` queda pendiente con un backoff largo (1 h), porque la cadena puede reactivarse.
- **Validación local fallida** (no debería pasar, porque las escrituras ya validan): el entrenamiento queda `rechazado` con `DATOS_INVALIDOS`, para no mandar basura.
- **Sin sesión de Supabase**: no procesa nada. La cola espera al próximo inicio de sesión de ese socio.

### D8. Varios socios en el mismo teléfono

Todas las consultas filtran por el `usuario_id` y el `gimnasio_id` activos. Si un socio cierra sesión con entrenamientos pendientes, quedan en el teléfono y se mandan cuando vuelva a entrar. El sincronizador solo procesa los del socio con sesión iniciada. C-15 expone `hayPendientes()` para que la pantalla de cerrar sesión pueda avisar; el aviso visual queda para C-16 o C-17.

### D9. Red y disparadores

`expo-network` (`getNetworkStateAsync` y `addNetworkStateListener`) da el estado de la conexión. El sincronizador corre:
- al abrir la app con sesión;
- al volver la conexión;
- al volver la app a primer plano (`AppState`);
- al terminar o editar un entrenamiento;
- cuando vence el próximo `proximo_intento` (un solo `setTimeout`).

Sin red, no intenta nada y no suma intentos. Igual, "conectado" no garantiza llegar al servidor: un fallo de red cuenta como error transitorio.

### D10. Foto del entreno

- **Al elegir la foto** en `terminar` o en una edición, se copia a `documentDirectory/fotos-entreno/{entrenamiento_id}.jpg` (`expo-file-system`). Así no depende de la caché del selector. Queda `foto_local` y una fila en `foto_pendiente`.
- **Al subirla**:
  - con red, el sincronizador sube el archivo a `fotos-entreno/{usuario_id}/{entrenamiento_id}/{uuid}.jpg`;
  - la política del bucket no exige que el entrenamiento ya exista en el servidor, así que la foto no espera a que el entrenamiento se sincronice;
  - al subirla, guarda `foto_path`, sube la versión y vuelve a encolar el entrenamiento;
  - si falla, aplica el mismo backoff que la cola.
- **Si el entrenamiento se sincroniza antes que la foto**, viaja sin `fotoPath`, y la foto lo actualiza después.
- **Al cambiar o quitar la foto**, se borra el archivo local. El archivo viejo del bucket no se borra en este change: limpiar los huérfanos de Storage queda como pendiente.
- **Al descartar**, se borra la copia local.

### D11. "Anterior" (RN-EN-02, RN-EN-03) — decidido: opción A, RPC nueva (usuario, 2026-12-03)

- **En el teléfono**, `anterior_por_ejercicio` guarda, por ejercicio, las series de la última sesión terminada que lo incluyó:
  - `terminar` la actualiza en el teléfono con las series completadas, aunque no haya red;
  - `useAnterior(ejercicioId)` devuelve la serie de la misma posición;
  - C-16 la usa para la columna "Anterior" y para precargar kg y reps; si no hay, usa el objetivo de la rutina.
- **Para llenarla desde el servidor** (teléfono nuevo, reinstalación o entrenos hechos en otro dispositivo), al abrir la app con conexión:
  - **Opción A (recomendada).** Nueva RPC `public.ultimas_series_por_ejercicio(p_gimnasio uuid)`, `security invoker`, que devuelve por ejercicio la última sesión terminada y no borrada del socio en la cadena: `(ejercicio_id, entrenamiento_id, inicio, series jsonb)`. Es una sola consulta y la base hace el trabajo. Las series van sin calentamientos ni series borradas, y en orden. Lleva su test pgTAP: solo los entrenamientos propios, solo la cadena pedida, sin los borrados, la más reciente, y el anónimo rechazado.
  - Opción B. Sin cambios en la base: leer por PostgREST los últimos 30 entrenamientos con sus ejercicios y series y armar la caché en el teléfono. No necesita migración, pero trae de más y pierde los ejercicios que no se hicieron en esos 30.
- **Cuando la caché y el servidor no coinciden**, gana la sesión más reciente por `inicio`. Así una sesión local que todavía no se sincronizó no queda tapada por una más vieja del servidor.

### D12. Rutinas y ejercicios sin conexión

- **Escritura de la caché**: cada vez que `useRutinas`, `useRutina` y la biblioteca de ejercicios traen datos con conexión, los escriben en `cache_catalogo` (write-through desde los `queryFn` de C-13 y C-11). Además, al abrir la app con conexión se refrescan en segundo plano las rutinas del socio (propias y asignadas) con sus ejercicios.
- **Lectura**: `useCatalogoSinConexion()` lee la caché validando con Zod; un registro que no valida se descarta. `empezar({ rutina })` usa la rutina de la caché si no hay red.
- **Pantallas de C-13**: no cambian en este change. Siguen mostrando "Sin conexión" con "Reintentar". Mostrar las rutinas en caché sin red es una decisión de pantalla, y queda para C-16, que es visual.
- **Ejercicios personales**: no se pueden crear sin red. Los que ya existen se ven desde la caché.

### D13. Tests

**Jest (jest-expo)** con un `BaseLocal` sobre `sql.js`: el mismo motor SQLite y el mismo SQL de las migraciones, en memoria, sin mocks de la base. Un servidor falso implementa la regla de versiones de C-14 (gana la mayor; reintentar la misma no cambia nada) y permite simular sin red, timeouts, 5xx y errores definitivos. Casos:
- **Modo avión completo**: empezar, registrar 3 ejercicios con 12 series, terminar; la cola queda pendiente. Al volver la red se manda una vez y queda sincronizado con las 12 series.
- **Cierre forzado**: se cierra la base a mitad de la sesión y se abre otra instancia sobre el mismo archivo (sql.js exportado e importado). La sesión en curso se detecta con todas las series confirmadas.
- **Reintentos sin duplicados**: la respuesta se pierde después de que el servidor guardó, y el reintento con la misma versión deja un solo entrenamiento en el servidor.
- **100 % de las series**: en cualquier camino (rechazo, error de red, versión mayor en el servidor) las series siguen en el teléfono o en el servidor; ninguna se pierde.
- **Backoff**: los tiempos crecen y se cortan en 15 min, y sin red no se suman intentos.
- **Errores definitivos**: el entrenamiento queda rechazado y no se reintenta; `reintentar` lo vuelve a encolar.
- **Conflicto**: con una versión mayor en el servidor, el teléfono adopta la del servidor.
- **Descartar**: no deja nada en la cola ni en el servidor.
- **Separación**: el socio B no ve ni manda lo del socio A.
- **Foto**: subida diferida, reintento y orden con la sincronización.
- **"Anterior"**: actualización local y fusión con el servidor por fecha.
- **Migraciones**: una base vacía llega a la última versión, y correrlas dos veces no hace nada.

**Integración**: un test de Jest, `src/offline/sincronizador.integracion.ts`, contra la Supabase local con un socio del seed. Manda el mismo entrenamiento dos veces y verifica con RLS que hay uno solo y con todas sus series. Corre con `pnpm --filter mobile test:integracion` y su propia configuración (`jest.integracion.config.js`: entorno `node` y `babel-preset-expo`, porque jest-expo reemplaza el `fetch` global y el cliente de Supabase no llegaría a la base). El sufijo `.integracion.ts` lo deja fuera del `pnpm test` normal. En CI corre en el job que ya levanta Supabase.

**Mocks de módulos nativos** en `jest.setup.ts`: `abrir-base` (sql.js en memoria), `expo-crypto` (`randomUUID` de `node:crypto`), `expo-network` (sin conexión) y `expo-file-system`, para que las pantallas existentes, que ahora montan el proveedor offline, sigan probándose.

**pgTAP**: `280_ultimas_series.test.sql` (si se elige la opción A de D11).

## Risks / Trade-offs

- **`sql.js` en los tests no es exactamente `expo-sqlite`**. Los dos son SQLite 3 y el SQL es estándar, pero pueden cambiar la versión del motor y el manejo de tipos. Mitigación: SQL simple, sin extensiones, booleanos como 0/1 y fechas como texto. Además, un test manual en un dispositivo, en la verificación: modo avión real y cerrar la app desde el sistema.
- **Reloj del teléfono adelantado o atrasado**: `inicio` y `fin` pueden quedar corridos. Se acepta, como en C-14.
- **Crecimiento de la base local**: los entrenamientos sincronizados se conservan 90 días y después se borran del teléfono (solo los `sincronizado`, nunca los pendientes ni los rechazados). El historial completo sigue en el servidor.
- **Un teléfono que pasa mucho tiempo sin red** junta varios entrenamientos en la cola. Se mandan de a uno, del más viejo al más nuevo, y uno que falla no bloquea a los demás.

## Migration Plan

- Base: una migración nueva que solo agrega la función (D11 A). No toca datos.
- Teléfono: la base local se crea al abrir la app. Los usuarios actuales no tienen nada que migrar.
- Rollback: quitar la capa no borra datos del servidor. La base local queda huérfana y se puede borrar en una migración local futura.

## UI Mockups

- Design system revision: 1
- Decision: no (no UI) — 2026-12-03. C-15 no crea pantallas: el aviso de retomar, los indicadores de pendiente y la sesión llegan con C-16 y C-17, que son visuales.
- Mockups: —
- Approval: —
- Preview: —
- Visual verify: —
