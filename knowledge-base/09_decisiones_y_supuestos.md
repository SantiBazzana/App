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
> **Reemplazada en parte por DD-13 (2026-11-30)**: los datos personales siguen siendo del titular (Ley 25.326), pero se guardan **por cadena** y no viajan entre las apps de distintas cadenas. Vale lo que sigue sobre que el admin nunca ve nutrición y sobre las métricas agregadas.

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

### DD-10 — El cliente es la cadena; las sedes son lugares dentro de ella
**Decisión** (usuario, 2026-11-30):
- El cliente que contrata la plataforma es la **cadena** (por ejemplo, LEVEL GYM). En la base y en el resto de la KB, `gimnasio` significa **la cadena**: es el tenant, con su `gimnasio_id`.
- Cada cadena tiene una o más **sedes** (tabla `sede`), y la marca blanca, el plan y la membresía del socio son de la cadena.
- Lo que es de una sede: dirección, horarios, máquinas con QR (módulo opcional, RN-EJ-09), administradores de sede y entrenadores que trabajan ahí.
**Contexto**: un socio de LEVEL entrena en distintas sedes según dónde esté.
**Alternativas consideradas**:
- Cada sede como gimnasio independiente: obliga a tener varias membresías y fragmenta el historial.
- Sin sedes: no permite métricas ni máquinas por sede.
**Justificación**: refleja cómo funcionan las cadenas y mantiene un único aislamiento (por cadena) en RLS.
**Trade-offs aceptados**: las políticas de los roles de sede (admin de sede, entrenador) suman una condición por sede.

### DD-11 — Una persona, una cadena activa
> **Reemplazada por DD-13 (2026-11-30)**: ya no hay "cadena activa" ni "Cambiar de gimnasio"; cada cadena tiene su propia app. Se conserva como historial.

**Decisión** (usuario, 2026-11-30, resuelve PA-01):
- Cada persona tiene **un solo login**. Puede tener membresías en más de una cadena, pero la app muestra **una cadena activa por vez**, con su marca, rutinas, desafíos y entrenadores. Si se suma a otra cadena, aparece "cambiar de gimnasio", como cambiar de cuenta.
- Lo que es de la cadena queda en la cadena; ninguna cadena ve a otra.
- Lo personal acompaña a la persona (DD-05): entrenamientos, récords, medidas, nutrición y fotos. Una cadena nueva no ve el historial anterior, salvo que el socio lo comparta.
**Alternativas consideradas**: cuentas totalmente separadas por cadena. Se descartó porque obliga a usar otro email (Supabase Auth admite un usuario por email) y el socio pierde su historial al cambiar de gimnasio.
**Justificación**: para el socio se siente como cuentas separadas, pero conserva su historial (Ley 25.326: los datos son suyos).

### DD-12 — Roles por cadena y por sede
**Decisión** (usuario, 2026-11-30):
- **Jefe de Administradores** (`jefe_admin`): uno o más por cadena (gerente o dueño). Crea sedes, da de alta y de baja a los administradores de sede y gestiona la marca de la cadena. Al principio la marca la carga el superadmin al dar de alta la cadena; desde la Fase 3, el Jefe de Administradores desde el panel.
- **Administrador de sede** (`admin_sede`): uno o más por sede, según cómo se organice cada cadena. Da de alta y de baja a los entrenadores de su sede y gestiona su sede.
- **Entrenador**: trabaja en una o más sedes de la cadena. Ve a los socios de esas sedes que dieron el consentimiento `compartir_entrenador` (texto: "con los entrenadores de tus sedes"), y de cada entrenamiento solo lo que el socio marcó como visible (IN-02).
- **Socio**: membresía con la cadena y una o más **sedes habituales**. Una sede se suma de tres formas: (a) la elige el socio, (b) automáticamente cuando registra un entrenamiento o escanea una máquina en esa sede, (c) automáticamente cuando entra por el control de acceso de la sede (integración futura, PA-19). Se guarda el origen de cada una.
**Justificación**: cada cadena define cuántos administradores tiene por sede, y la plataforma no lo impone.

### DD-13 — Una app por cadena, con datos por cadena
**Decisión** (usuario, 2026-11-30; change C-51, reemplaza DD-11 y en parte DD-05):
- Cada cadena cliente tiene **su propia app** en las tiendas (por ejemplo, "LEVEL GYM TRAINING"), generada desde el mismo código con una configuración por cliente (`apps/mobile/clientes/`, `APP_CLIENTE`). La app queda fija a su cadena: no hay "Cambiar de gimnasio".
- Cada gimnasio publica con **su propia cuenta de empresa** de Apple y Google (con D-U-N-S), y el proveedor de la plataforma es administrador. En la tienda figura el gimnasio como vendedor (Apple 4.2.6: las apps de plantilla las publica el dueño del contenido).
- **Una sola base** por ahora. Con nuevos clientes se decide si van a la misma base o a un proyecto nuevo; la conexión es configuración de cada build (`EXPO_PUBLIC_SUPABASE_*`).
- **Cuentas (opción A)**: un mismo email es un mismo usuario de Auth (misma contraseña, Google o Apple), pero **todo lo demás es de cada cadena**: perfil (`perfil_cadena`), preferencias, entrenamientos, comidas, medidas y fotos. Los datos no viajan entre apps. Si un socio cambia de gimnasio, empieza de cero, salvo que se lleve sus datos con la exportación (C-25).
- **Interruptor de servicio**: la app consulta sin sesión el estado de su cadena (`estado_servicio`). De baja, muestra "Este servicio finalizó"; suspendida, muestra un aviso y deja solo leer.
- **Regla para los changes que vienen**: toda tabla de datos personales lleva `gimnasio_id` y su RLS exige `usuario_id = auth.uid()` **y** membresía en esa cadena. La exportación y el borrado de C-25 trabajan por cadena.
**Contexto**: el usuario espera que los dueños valoren la exclusividad de tener su propia app, y que una baja por contrato sea limpia (exportar y borrar solo los datos de esa cadena).
**Alternativas consideradas**: una sola app con varias cadenas (DD-11, descartada); contraseñas independientes por app, que requieren una base por cliente (queda como opción premium).
**Trade-offs aceptados**: una persona en dos cadenas carga sus datos dos veces; la contraseña es la misma en todas las apps; cada release se compila una vez por cliente (se automatiza en C-49).

### DD-14 — Sesión en vivo: descanso opcional, series sin marcar y pantalla que se bloquea
**Decisión** (usuario, 2026-12-04; change C-16):
- **Descanso**: no hay descanso por defecto. Al marcar una serie, el temporizador arranca solo si el ejercicio tiene un descanso definido (en la rutina o desde la sesión); en una superserie, con el último ejercicio del grupo. El botón de descanso deja elegir un tiempo a mano: rápidos de 0:30 a 5:00 o a medida, de 0:05 a 15:00. Ajusta RN-EN-04, que decía que el descanso arrancaba siempre al marcar.
- **Terminar**: pide confirmación y muestra el aviso "Entrenamiento guardado"; el resumen llega en C-17. Las series sin marcar se guardan como no hechas (no suman volumen ni récords) y la confirmación las cuenta; sin ninguna marcada no se puede terminar.
- **Presentación**: la sesión ocupa la pantalla completa y, minimizada, queda una barra sobre las pestañas para volver.
- **Pantalla**: la sesión no mantiene la pantalla encendida; el teléfono se bloquea con el tiempo que tenga configurado cada persona.
**Contexto**: el usuario prefiere que el descanso sea algo que cada uno elige y no un temporizador que aparece en todas las series. Lo de la pantalla lo decidió después de probarlo en su iPhone: una sesión de dos horas con la pantalla prendida gasta mucha batería, y el fin del descanso igual llega como notificación.
**Alternativas consideradas**: descanso por defecto para todos los ejercicios (RN-EN-04 original); descartar las series sin marcar al terminar; mantener la pantalla encendida durante la sesión.
**Trade-offs aceptados**: quien no define descansos no tiene temporizador automático; con la pantalla bloqueada hay que desbloquear el teléfono para registrar la serie siguiente.

## Supuestos inferidos

### SU-01 — Un usuario puede tener varias membresías
**Supuesto**: la misma cuenta puede ser socio de más de un gimnasio, o socio y entrenador.
**Origen**: la spec define Membresía como usuario-gimnasio-rol.
**Estado**: **confirmado** por el usuario el 2026-11-30 (ver DD-10, DD-12 y DD-13): membresías por cadena y roles por sede. Desde DD-13, la misma cuenta usa una app distinta por cada cadena.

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
**Cómo validar**: PA-13. **Confirmado por el usuario el 2026-12-09 (C-26).**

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
