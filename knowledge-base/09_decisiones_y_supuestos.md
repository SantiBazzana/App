# Decisiones y Supuestos

## Decisiones documentadas

### DD-01 — App móvil con React Native + Expo
**Decisión**: React Native + Expo (Expo Router, EAS).
**Contexto**: la spec pide elegir entre React Native con Expo y Flutter, y justificar.
**Alternativas consideradas**: Flutter.
**Justificación**: un solo lenguaje (TypeScript) en móvil, web y Edge Functions; lógica de dominio compartida en `packages/shared`; actualizaciones OTA con EAS Update; buen soporte de SQLite, cámara, notificaciones y HealthKit/Health Connect vía módulos de Expo. Decisión del usuario (2026-11-24).
**Trade-offs aceptados**: rendimiento de animaciones un poco menor que Flutter; algunas integraciones nativas (Health Connect) pueden requerir un development build en lugar de Expo Go.

### DD-02 — Supabase como backend del MVP
**Decisión**: Supabase (Postgres, Auth, Storage, RLS, Edge Functions, pg_cron).
**Contexto**: la spec permite proponer Supabase o Firebase para acelerar el MVP.
**Alternativas consideradas**: API propia (Fastify/NestJS + Postgres + S3); Firebase.
**Justificación**: Postgres real (la spec pide PostgreSQL), RLS para multi-tenant, Auth con Google/Apple, Storage con URLs firmadas y cron, todo integrado. Decisión del usuario (2026-11-24).
**Trade-offs aceptados**: dependencia de un proveedor (mitigada: es Postgres estándar y se puede migrar); Edge Functions en Deno; la lógica compleja en SQL/RLS requiere tests pgTAP.

### DD-03 — Multi-tenant con base compartida y `gimnasio_id` + RLS
**Decisión**: una sola base; aislamiento por `gimnasio_id` y membresías, aplicado con RLS.
**Alternativas**: un esquema por gimnasio; un proyecto Supabase por gimnasio.
**Justificación**: más simple de operar y de migrar; escala bien para cientos de gimnasios; permite que un usuario pertenezca a varios gimnasios.
**Trade-offs**: un error en una política RLS puede filtrar datos → tests pgTAP obligatorios de acceso cruzado.

### DD-04 — Offline con SQLite + outbox propia
**Decisión**: SQLite local (`expo-sqlite`, opcionalmente con Drizzle) + cola outbox + RPC de sync idempotente, solo para el módulo de entrenamiento (y caché de lectura del resto).
**Alternativas**: PowerSync (sync gestionado con Supabase), WatermelonDB, RxDB.
**Justificación**: el alcance offline es acotado (una sesión que se escribe en un solo dispositivo), así que una outbox simple alcanza y evita otra dependencia paga.
**Trade-offs**: hay que mantener el esquema local y las migraciones del cliente. Si más adelante se necesita offline completo (nutrición incluida), reevaluar PowerSync (PA-06).

### DD-05 — Los datos personales pertenecen al usuario, no al gimnasio
**Decisión**: nutrición, medidas, fotos y contenido personal se asocian a `usuario_id`; `gimnasio_id` en entrenamientos solo como contexto para métricas agregadas.
**Justificación**: la spec dice que el admin nunca ve nutrición; la Ley 25.326 pone al titular en el centro; el socio puede cambiar de gimnasio.
**Trade-offs**: las métricas del gimnasio se calculan con RPC agregadas en lugar de consultas directas.

### DD-06 — Identificadores de base de datos en español
**Decisión**: tablas, columnas y enums en español `snake_case` (gimnasio, membresia, serie_registrada).
**Justificación**: trazabilidad 1:1 con la spec y con la KB; el equipo y el dominio son hispanohablantes.
**Trade-offs**: mezcla con APIs y librerías en inglés. Sin tildes ni ñ en identificadores (`anio`, `tamano_texto`).

### DD-07 — Pesos en kg y distancias en metros como unidad canónica
**Decisión**: almacenar en unidades métricas y convertir solo al mostrar.
**Justificación**: evita errores de redondeo acumulados y simplifica récords y comparaciones.

### DD-08 — La IA de fotos corre en el servidor y cruza con la base propia
**Decisión**: Edge Function que llama al modelo; los valores finales salen de la base de alimentos cuando hay coincidencia.
**Justificación**: protege la API key, permite cuotas por plan y reintentos, y responde a la advertencia del estudio sobre subestimación de calorías que cita la spec.

### DD-09 — Monorepo pnpm + Turborepo
**Decisión**: `apps/mobile`, `apps/web`, `packages/shared`, `supabase/`.
**Justificación**: tipos y lógica compartidos; un solo repo (SantiBazzana/App).

## Supuestos inferidos

### SU-01 — Un usuario puede tener varias membresías
**Supuesto**: la misma cuenta puede ser socio de más de un gimnasio, o socio y entrenador.
**Origen**: la spec define Membresía como usuario-gimnasio-rol.
**Riesgo si es falso**: modelo más complejo de lo necesario (bajo).
**Cómo validar**: PA-01.

### SU-02 — No hay usuarios sin gimnasio
**Supuesto**: todo socio entra por invitación de un gimnasio; no hay versión B2C.
**Origen**: modelo SaaS para gimnasios y alta por invitación.
**Riesgo**: si se quiere B2C, cambia el onboarding y la marca por defecto.
**Cómo validar**: PA-02.

### SU-03 — El MVP no tiene panel web
**Supuesto**: en la Fase 1 los gimnasios, invitaciones y plantillas se crean por seed/SQL o con una pantalla mínima de superadmin.
**Origen**: la Fase 1 incluye "alta por invitación", pero el panel es de la Fase 3.
**Riesgo**: no se puede probar con un gimnasio real sin intervención técnica.
**Cómo validar**: IN-03.

### SU-04 — Conflictos de sync: gana la última versión
**Supuesto**: una sesión se edita en un solo dispositivo; ante conflicto gana la `version` mayor y las series se fusionan por UUID.

### SU-05 — Gimnasio suspendido = solo lectura
**Supuesto**: si el gimnasio deja de pagar, sus socios pueden ver y exportar sus datos pero no registrar nada nuevo.
**Cómo validar**: PA-13.

### SU-06 — Las series de calentamiento no cuentan
**Supuesto**: se excluyen de volumen, récords y 1RM (comportamiento estándar de apps de referencia).

### SU-07 — RPE y RIR son excluyentes por serie
**Supuesto**: el socio elige en configuración cuál usar.

### SU-08 — Epley solo hasta 12 reps
**Supuesto**: por encima de 12 reps la estimación pierde precisión; no se muestra.

### SU-09 — Músculos secundarios cuentan 0,5 serie

### SU-10 — Ajustes calóricos por objetivo
**Supuesto**: −20 % para bajar grasa y +10 % para ganar músculo. La spec no da valores.
**Estado**: aceptado por el usuario el 2026-11-30 como **valor por defecto configurable** (`packages/shared/src/nutricion/parametros.ts`).
**Cómo validar**: con un nutricionista (PA-07). Si cambia, se edita ese archivo y el spec `metas-nutricionales`.

### SU-11 — Reparto de macros inicial
**Supuesto**: proteínas 1,8–2,0 g/kg, grasas 25 %, carbohidratos el resto.
**Estado**: aceptado por el usuario el 2026-11-30 como **valor por defecto configurable** (mismo archivo que SU-10).
**Cómo validar**: PA-07.

### SU-12 — Compresión de imagen
**Supuesto**: lado mayor 1024 px, JPEG ~0,7; suficiente para identificar alimentos y barato.
**Cómo validar**: benchmark en la Fase 2.

### SU-13 — Zona horaria por gimnasio
**Supuesto**: rachas, días de comida y resúmenes usan la hora local del socio (por defecto, la zona del gimnasio).
