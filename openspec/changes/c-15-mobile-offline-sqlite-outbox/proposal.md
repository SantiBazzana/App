# Proposal

## Why

En el gimnasio la señal suele ser mala, y una serie registrada no se puede perder (RN-EN-01). C-14 dejó lista la base: las tablas de entrenamientos y la RPC `sync_entrenamiento`, que es idempotente. Falta la mitad del teléfono:
- guardar la sesión en el teléfono en cada cambio;
- mandarla cuando haya red, con reintentos que no dupliquen nada;
- recuperarla si la app se cierra a mitad del entreno;
- tener a mano, sin conexión, lo que la sesión necesita: rutinas, ejercicios y lo que hizo el socio la última vez ("Anterior").

C-16 (la pantalla de la sesión en vivo) se apoya en esta capa (DD-04, Flujo 2).

## What Changes

- **Base local en el teléfono** (`apps/mobile/src/offline/`) sobre SQLite (`expo-sqlite`), con un esquema propio versionado y migraciones que corren al abrir la app. Todo queda separado por socio y por cadena.
- **Sesión local**: crear un entrenamiento con UUID del teléfono (con rutina o vacío), agregar, quitar y reordenar ejercicios, registrar y editar series, terminarlo y descartarlo. Cada cambio se guarda en una transacción en el momento. Solo puede haber una sesión en curso por socio y dispositivo (RN-EN-11).
- **Identificador del dispositivo**, estable entre aperturas de la app, que viaja en `dispositivoId`.
- **Retomar después de un cierre**: al abrir la app se detecta la sesión en curso con todas sus series. Descartarla la borra del teléfono y nunca la manda al servidor (RN-EN-08).
- **Outbox y sincronizador**:
  - un entrenamiento terminado (o editado o borrado después) queda en la cola con su versión;
  - el sincronizador lo manda entero a `sync_entrenamiento` cuando hay red;
  - reintenta con backoff exponencial y no lo duplica, porque reintentar la misma versión no cambia nada en el servidor;
  - aplica la respuesta del servidor: versión final y récords nuevos;
  - si el servidor rechaza un entrenamiento, lo conserva en el teléfono marcado como rechazado, sin perder series;
  - expone el estado de cada entrenamiento (pendiente, sincronizado o rechazado) y la cantidad de pendientes.
- **Detección de red** (`expo-network`) y disparo de la sincronización al abrir la app, al volver la conexión, al volver a primer plano y al terminar un entreno.
- **Foto del entreno con subida diferida**: la foto se copia a una carpeta de la app, se sube al bucket `fotos-entreno` cuando hay red y el entrenamiento ya está en el servidor, y después se sincroniza su ruta.
- **Caché de "Anterior"**: por cada ejercicio, las series de la última sesión que lo incluyó (RN-EN-02, RN-EN-03). Se llena desde el servidor al abrir la app con conexión, y se actualiza en el teléfono al terminar un entreno, también sin red.
- **Nueva RPC `ultimas_series_por_ejercicio`**: devuelve esas series desde la base, para un teléfono nuevo o reinstalado. Lleva test pgTAP.
- **Caché de rutinas y ejercicios** para entrenar sin señal: lo que trae la app con conexión se guarda en SQLite, y la sesión lo lee sin red.
- **Tests (Jest, con un SQLite real en memoria)**: modo avión completo, cierre forzado a mitad de la sesión, reintentos sin duplicados, 100 % de las series conservadas, backoff, rechazos, conflicto de versiones, descarte y separación por socio. Un test de integración contra Supabase local prueba que reintentar no duplica.

Fuera de alcance:
- la pantalla de la sesión, el aviso de "retomar" y los indicadores de pendiente (C-16 y C-17);
- el cálculo y la presentación del resumen (C-17);
- el offline de nutrición (DD-04 lo deja solo para entrenamientos).

## Capabilities

### New Capabilities
- `entrenamiento-sin-conexion`: base local, sesión local, retomar y descartar, outbox y sincronización con backoff, foto diferida, caché de "Anterior" y de rutinas y ejercicios.

### Modified Capabilities
- `entrenamientos-y-sincronizacion`: se suma la RPC `ultimas_series_por_ejercicio`.

## Impact

- **Móvil**:
  - dependencias nuevas: `expo-sqlite`, `expo-network` y `expo-file-system` (con `npx expo install`); `sql.js` solo para los tests;
  - código nuevo en `src/offline/` y un proveedor en `src/estado/offline.tsx`;
  - `jest.setup.ts` suma los mocks de red y archivos.
- **Base**: migración `supabase/migrations/20261210120000_ultimas_series.sql`, el test `supabase/tests/280_ultimas_series.test.sql` y los tipos regenerados (`pnpm db:types`).
- **Shared**: sin cálculos nuevos. Se reutilizan `entrenamientoSyncSchema` y los tipos.
- **Governance**: ALTO (datos del usuario en el teléfono). Se propone y se espera la aprobación antes de escribir código.
- **Visual**: no. No hay pantallas nuevas; las arma C-16.
