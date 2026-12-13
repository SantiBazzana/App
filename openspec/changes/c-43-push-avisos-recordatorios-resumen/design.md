# Design

## Context

Motivación en `proposal.md` (Why). Lo que ya existe y condiciona el diseño:

- Cada cadena tiene su propia app (DD-13). Un mismo socio en dos cadenas tiene dos apps y dos tokens de Expo, y cada token es de una sola cadena.
- `expo-notifications` ya está instalado y configurado (`app.config.ts`); hoy solo programa el aviso local del descanso (`apps/mobile/src/lib/descanso.ts`).
- pg_cron y pg_net ya se usan para llamar Edge Functions con una clave guardada en Vault (`privado.pedir_limpieza_exportaciones`, C-25). `enviar-push` copia ese patrón.
- `privado.socios_en_riesgo(p_gimnasio)` (C-42) devuelve el segmento en el momento; `socios_de_mi_alcance` (C-36) define qué socios alcanza cada rol.
- `entrenamiento` ya trae `series_total` y volumen calculados por el servidor (C-14); `registro_comida` e `item_registro_comida` (C-21) y `meta_nutricional` (C-20) son del socio y el admin no los lee (RN-GI-04).
- `gimnasio.zona_horaria` existe desde C-03; `sede.zona_horaria` puede pisarla.
- La matriz de acceso (`440_matriz_acceso`) y `borrar_datos_titular` deben conocer toda tabla con datos personales.

## Goals / Non-Goals

**Goals:**
- Que ninguna push lleve datos de salud ni de alimentación: el contenido pasa por Expo, Apple y Google.
- Que el admin pueda llegar a un segmento sin ver nada más de lo que ya ve en Socios y en Socios en riesgo.
- Que el socio controle qué le llega, y que apagar la push no le haga perder el aviso.
- Una sola puerta hacia Expo, con reintentos y limpieza de tokens.

**Non-Goals:**
- Medir aperturas o lecturas de avisos para el gimnasio.
- Programar avisos a futuro, segmentos a medida o pruebas A/B.
- Recordatorios inteligentes (que aprendan el horario del socio).
- Notificaciones del navegador en el panel.

## Decisions

### D1. Modelo de datos
- `dispositivo_push`: `id`, `usuario_id`, `gimnasio_id`, `expo_token` (único), `plataforma` (`ios` | `android`), `creado_en`, `ultimo_uso`. Un token registrado de nuevo por otra persona cambia de dueño (mismo teléfono, otra cuenta).
- `preferencia_notificacion`: `usuario_id`, `gimnasio_id`, `avisos`, `comentarios`, `resumen` (booleanos, encendidos por defecto), `actualizado_en`. Sin fila valen los defaults.
- `aviso`: `id`, `gimnasio_id`, `sede_id` (nula = toda la cadena), `solo_en_riesgo`, `titulo` (≤ 60), `cuerpo` (≤ 300), `creado_por`, `creado_en`, `enviado_en`, `destinatarios`. Sin `programado_para` (Non-Goals); el campo del modelo de la KB se deja para cuando se programe.
- `notificacion`: `id`, `usuario_id`, `gimnasio_id`, `tipo` (`aviso` | `comentario` | `resumen`), `aviso_id`, `comentario_id`, `semana` (lunes, para el resumen), `creada_en`, `leida_en`, `push_estado` (`pendiente` | `enviada` | `omitida` | `fallida`), `push_intentos`, `push_enviada_en`. El texto se arma al mostrarla desde el aviso o el comentario: si el entrenador edita el comentario, la bandeja muestra la versión nueva. Sin `payload` libre, para que nadie guarde ahí datos sensibles.

RLS: el socio lee y marca leídas sus notificaciones de la cadena, y lee y cambia sus preferencias y dispositivos. El admin lee los avisos de su alcance (Jefe: toda la cadena; admin de sede: los de sus sedes y los de toda la cadena) y nunca lee `notificacion`, `dispositivo_push` ni `preferencia_notificacion`. El entrenador y el superadmin no leen ninguna. Escritura solo por RPC.

### D2. Envío por cola, no en línea
Crear un aviso, un comentario o un resumen solo inserta filas de `notificacion` con `push_estado = 'pendiente'` (o `omitida` si la preferencia está apagada o no hay dispositivo). pg_cron llama a `enviar-push` cada minuto; la función toma hasta 1.000 pendientes con `for update skip locked` (RPC `push_pendientes`, solo service role), arma los mensajes, manda a Expo de a 100 y registra el resultado (`push_registrar_resultado`). Reintenta hasta 3 veces; `DeviceNotRegistered` borra el token. Los recibos de Expo se consultan en la corrida siguiente.
*Alternativa*: llamar a Expo desde el trigger con pg_net. Se descarta: sin reintentos ordenados y con la clave de Expo en la base.

### D3. Contenido de cada push
- Aviso: título y texto del aviso, tal cual.
- Comentario: "Tu entrenador te comentó" y el nombre del entrenador, sin el texto del comentario.
- Resumen: "Tu semana está lista" y "Mirá cómo te fue", sin números.
Todas llevan en `data` solo `tipo` e `id`, para abrir la pantalla correcta. Ningún texto de nutrición, medidas ni contenido de entrenamientos sale del servidor por push.

### D4. Segmentos y permisos de los avisos
RPC `crear_aviso(p_gimnasio, p_sede, p_solo_en_riesgo, p_titulo, p_cuerpo)` y `alcance_de_aviso(...)` (cuántos socios recibirían, sin nombres). Socios activos de la cadena o de la sede (por sedes habituales, como en C-42); con `solo_en_riesgo`, la intersección con `privado.socios_en_riesgo` al momento de crear. El Jefe manda a toda la cadena o a cualquier sede; el admin de sede, solo a sus sedes. Errores: `SIN_PERMISO`, `CADENA_SUSPENDIDA`, `DATOS_INVALIDOS`, `LIMITE_DIARIO`, `SIN_DESTINATARIOS`.
Límite: 5 avisos por cadena por día (zona de la cadena), para que el canal no se vuelva spam y los socios no apaguen todo. Un aviso enviado no se edita ni se borra (ya llegó).

### D5. Recordatorios locales
Los programa la app con `expo-notifications` según lo que el socio elige en Recordatorios: entrenar (días de la semana y una hora) y registrar comidas (hasta 3 horarios, todos los días). Se guardan en el teléfono (SQLite/Zustand persistido), no en la base. Al terminar un entrenamiento se cancela el recordatorio de entrenar de ese día. Apagados por defecto; activar uno pide el permiso del sistema si falta. El armado de la agenda (qué disparar y cuándo) vive en `packages/shared` con tests.
*Alternativa*: push desde el servidor. Se descarta: no anda sin conexión, suma tráfico y guarda hábitos del socio en la base sin necesidad.

### D6. Resumen semanal
pg_cron corre cada hora `privado.crear_resumenes()`: para cada cadena activa donde es lunes y la hora local es 9 (zona de la cadena), crea una `notificacion` de tipo `resumen` por socio activo con actividad la semana anterior (un entrenamiento que cuenta o una comida registrada). Idempotente por (`usuario_id`, `gimnasio_id`, `semana`) con índice único.
Los números los calcula al abrir `mi_resumen_semanal(p_gimnasio, p_semana)`, `security definer` atada a `auth.uid()`: entrenamientos que cuentan, volumen total, y, si el socio tiene el consentimiento de nutrición, el promedio diario de kcal y proteínas de los días con al menos una comida contra la meta vigente. Devuelve también cuántos días registró, para que el promedio no engañe. No hay variante para staff ni superadmin. La presentación (diferencia contra la meta y contra la semana anterior) se calcula en `packages/shared`.
La zona es la de la cadena (SU-13, sin zona por socio todavía).

### D7. Pantallas de la app
- **Notificaciones** (desde un ícono de campana en Inicio con contador de no leídas, y desde Perfil): lista de las últimas 60 días, de a 20; tocar una la marca leída y abre el aviso, el comentario o el resumen.
- **Preferencias de notificaciones** (Perfil): tres interruptores y el estado del permiso del sistema, con un enlace a los ajustes del teléfono si está denegado.
- **Recordatorios** (Perfil): los dos recordatorios con sus horarios.
- **Resumen de la semana**: tarjetas de entrenamientos, volumen, kcal y proteínas contra meta; con flechas para la semana anterior.
- La tarjeta "Tu entrenador te comentó" de Inicio (C-37) se mantiene.

### D8. Panel, Avisos
Ruta `avisos` (Jefe y admin de sede): formulario con destino (cadena o sede), "solo socios en riesgo", título, texto, vista previa de cómo se ve la push y el número de destinatarios antes de confirmar. Diálogo de confirmación con ese número. Historial con fecha, autor, destino y destinatarios. Desde Métricas → Socios en riesgo, un botón "Mandar un aviso" abre el formulario con el segmento ya elegido.

### D9. Registro del dispositivo
Al entrar a la app con sesión y membresía activa, si el permiso ya está concedido, `registrar_dispositivo(p_gimnasio, p_token, p_plataforma)`. El permiso se pide la primera vez que el socio activa algo que lo necesita o al terminar la bienvenida, no al abrir la app. Al cerrar sesión, `quitar_dispositivo(p_token)`. Al borrar la cuenta, se borra todo (D10).

### D10. Datos del titular
La exportación suma preferencias, dispositivos (sin el token completo) y notificaciones. `borrar_datos_titular` borra las cuatro cosas del titular en esa cadena. Los avisos los escribe el gimnasio y no son del socio: quedan, con `creado_por` nulo si quien lo creó borra su cuenta.

## Risks / Trade-offs

- [Un aviso a toda la cadena genera miles de filas] → inserción en una sola sentencia; la cola manda 1.000 por minuto. Se mide con 5.000 socios.
- [Expo cae o rechaza] → reintentos y estado `fallida`; el aviso igual está en la bandeja.
- [El socio apaga la push y no lee la bandeja] → aceptado: RN-GI-05 manda respetar la preferencia.
- [El gimnasio sabe cuántos socios hay en riesgo en una sede chica] → ya lo ve en Métricas (C-42); el número de destinatarios no agrega nada.
- [Zona de la cadena para el resumen] → un socio de una sede en otra zona lo recibe a otra hora local. Raro hoy; si pasa, se usa `sede.zona_horaria`.
- [Recordatorios locales se pierden al reinstalar] → la app los vuelve a pedir; es un ajuste del teléfono.

## Migration Plan

1. Migración `20261231120000_notificaciones.sql`: tipos, tablas, RLS, RPC con `revoke`/`grant` explícitos, trigger en `comentario`, actualización de `borrar_datos_titular` y de la exportación, y los dos `cron.schedule`.
2. Edge Function `enviar-push` y secreto `EXPO_ACCESS_TOKEN`; sin el secreto o sin la URL en Vault, la tarea no hace nada (como en C-25).
3. App y panel. Una app vieja sin registro de token sigue funcionando: sus socios solo ven los avisos en la bandeja cuando actualizan.
4. Rollback: migración inversa que borra tareas, trigger, funciones y tablas. Se pierden avisos y notificaciones, que no son datos de entrenamiento ni de nutrición.

## Decisiones aprobadas

Aprobadas por el usuario el 2026-12-13, todas con la opción recomendada (R):

1. **Recordatorios**: (R) locales en el teléfono, sin servidor (D5) · push desde el servidor.
2. **Resumen sin números en la push**: (R) la push solo dice "Tu semana está lista" y los números se ven en la app (D3, D6) · la push incluye entrenamientos y kcal.
3. **Avisos del entrenador (PA-14)**: (R) por ahora no; Avisos sale de la navegación del entrenador · el entrenador manda avisos solo a sus socios asignados.
4. **Segmentos**: (R) cadena o sede × todos o solo en riesgo, enviados en el momento · sumar programación a futuro.
5. **Bandeja en la app**: (R) pantalla Notificaciones con todo lo recibido, aunque la push esté apagada · solo push.
6. **Preferencias**: (R) tres interruptores (avisos, comentarios, resumen), encendidos por defecto; recordatorios apagados por defecto · todo apagado hasta que el socio lo active.
7. **Límite de avisos**: (R) 5 por cadena por día, título ≤ 60 y texto ≤ 300 · sin límite.
8. **Resumen a quién**: (R) solo a socios con actividad la semana anterior · a todos los socios activos.
9. **Promedio de kcal y proteínas**: (R) sobre los días con al menos una comida registrada, mostrando cuántos días fueron · sobre los 7 días.
10. **Push de comentarios del entrenador**: (R) sí, sin el texto del comentario · no, solo la tarjeta de Inicio.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-13)
- Mockups: `openspec/changes/c-43-push-avisos-recordatorios-resumen/mockups/` (`panel.html`, `app.html`, `README.md`)
- Approval: approved (2026-12-13, by user)
- Preview: rendered (2026-12-13, `mockups/previews/`, 1440×900 y 390×844)
- Visual verify: panel passed (2026-12-13, `mockups/verify/`: Avisos en 1440×900 y 390×844 contra la base local, envío de punta a punta, sin desborde horizontal; "Socios en riesgo" sin filas en la semilla, así que el botón no se ve en vivo). App móvil: manual — cubierta por pruebas RNTL, sin captura de pantallas (pendiente revisar en dispositivo).

## Resultados de la medición (tarea 1.11, base local, 2026-12-13)

- Aviso a 5.005 socios (`crear_aviso`): 93 ms; `alcance_de_aviso`: 8 ms.
- `crear_resumenes` con 5.000 socios con actividad: 172 ms (5.000 resúmenes).
- Desvío respecto del diseño: la Edge Function lee solo el ticket de Expo (no hay recibos); `DeviceNotRegistered` se detecta en el ticket.
