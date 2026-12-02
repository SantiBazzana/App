# Proposal

## Why

El socio va a registrar sus entrenamientos sin conexión: la app los guarda en el teléfono y los manda al servidor cuando hay red (DD-04, Flujo 2). Hoy la base no tiene dónde guardarlos, y C-15 (outbox en el teléfono), C-16 (sesión en vivo) y C-17 (historial y récords) dependen de este modelo. C-14 crea las tablas, sus permisos y la RPC de sincronización.

La sincronización tiene que poder reintentarse sin duplicar nada y sin perder series (RN-EN-01). Además, el servidor recalcula el volumen y los récords, para que el historial no dependa de lo que mande un teléfono (RN-PR-02).

## What Changes

- **Entrenamientos del socio** dentro de la cadena de la app (DD-13). Cada uno tiene:
  - UUID generado en el teléfono y `version` para la sincronización;
  - rutina de origen (o ninguna, si es un entreno vacío), sede, inicio, fin y duración;
  - título, notas y foto;
  - visibilidad para el entrenador (`visible_entrenador`, apagada por defecto);
  - volumen y cantidad de series calculados por el servidor;
  - borrado lógico.
- **Ejercicios del entrenamiento** en orden, con superseries, nota y descanso, y **series registradas** con tipo (calentamiento, normal, al fallo, drop set), peso, repeticiones, duración, distancia, RPE o RIR y si se completó. Los campos permitidos dependen del tipo de ejercicio (RN-EJ-03), y RPE y RIR se excluyen (SU-07).
- **RPC `sync_entrenamiento`**: recibe el entrenamiento completo y lo guarda.
  - Es idempotente: reintentar la misma versión no cambia nada.
  - Gana la versión mayor, y las series se fusionan por UUID; una serie borrada queda marcada para que una versión vieja no la reviva (SU-04).
  - Devuelve el estado final, con los récords nuevos de ese entrenamiento.
- **Récords personales** del socio por ejercicio y tipo de récord (mayor peso, mejor 1RM estimado, mayor volumen en una serie, más repeticiones, mayor distancia, mayor duración), recalculados por el servidor sobre el historial cada vez que un entrenamiento cambia (RN-PR-01, RN-PR-02).
- **Una sola sesión en curso por socio y dispositivo** (RN-EN-11).
- **Comentarios del entrenador** en los entrenamientos que puede ver.
- **Permisos**:
  - el socio ve y escribe lo suyo;
  - el entrenador solo lee los entrenamientos con `visible_entrenador` y consentimiento `compartir_entrenador` vigente (IN-02), y también los ejercicios personales que aparecen en ellos;
  - el admin y el superadmin no leen entrenamientos: solo tendrán métricas agregadas, en otro change.
- **Bucket privado `fotos-entreno`**, con carpeta por socio.
- **RPC `ejercicios_recientes`**: los últimos ejercicios que usó el socio en la cadena, para la sección "Recientes" de la biblioteca (C-11).
- **`packages/shared`**: el enum de tipos de récord, el esquema Zod del pedido de sincronización y los tipos de la base regenerados.
- **Seed de desarrollo**: dos entrenamientos ficticios del socio de prueba, uno visible para su entrenadora.
- **Tests pgTAP**: idempotencia ante reintentos, conflicto de versiones, fusión de series, récords, acceso cruzado entre cadenas y roles, y cadena suspendida.

## Capabilities

### New Capabilities
- `entrenamientos-y-sincronizacion`: entrenamientos, ejercicios y series registradas, la sincronización idempotente, los récords personales, los comentarios del entrenador, quién ve cada cosa y los ejercicios recientes.

### Modified Capabilities
- `biblioteca-de-ejercicios`: el entrenador puede leer un ejercicio personal del socio cuando aparece en un entrenamiento que le comparte.

## Impact

- **Base**: una migración nueva con los enums, las tablas `entrenamiento`, `ejercicio_de_entrenamiento`, `serie_registrada`, `record_personal` y `comentario`, índices, triggers, políticas RLS, el bucket y las RPC. También seed y tests pgTAP.
- **`packages/shared`**: enum, esquema de sincronización y tipos.
- **Sin cambios visuales**: la app empieza a usar esto en C-15 y C-16. No requiere mockup.
- **Governance ALTO**: no se escribe la migración hasta que el usuario apruebe este plan.
- **Decidido con el usuario** (2026-12-02, detalle en design):
  - el recálculo del servidor es una excepción acotada a la regla dura 6, con tests de paridad (D6);
  - `mayor_duracion` se suma a los tipos de récord y `menor_tiempo` queda sin calcular en Fase 1 (D7);
  - el peso corporal para el volumen lo manda el teléfono, porque las medidas corporales todavía no existen (D6);
  - con la cadena suspendida se aceptan los entrenamientos que empezaron antes de la suspensión; para eso `gimnasio` suma la columna `suspendida_en` (D9).
