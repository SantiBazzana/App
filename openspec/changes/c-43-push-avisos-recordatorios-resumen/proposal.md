# Proposal

## Why

El gimnasio ya ve quién dejó de venir (C-42), pero no tiene cómo hablarle: hoy la única forma de llegar al socio desde la app es el comentario del entrenador, que solo se ve al abrirla. Tampoco hay nada que ayude al socio a sostener el hábito entre visita y visita. C-43 cierra la parte de retención de la Fase 3: avisos del gimnasio con push segmentadas (US-076, RN-GI-05), recordatorios que elige el socio (US-081) y un resumen semanal de los lunes (US-082, RN-MO-02, Flujo 8). Las dependencias (C-20 nutrición, C-35 y C-36 panel y socios, C-42 socios en riesgo) están hechas.

## What Changes

- **Notificaciones en la app**: la app de cada cadena registra su token de Expo al ingresar (con el permiso del sistema) y lo da de baja al cerrar sesión. Cada socio elige qué notificaciones push recibe: avisos del gimnasio, comentarios del entrenador y resumen semanal. Lo que se apaga deja de llegar como push, pero sigue en la pantalla **Notificaciones** de la app.
- **Edge Function `enviar-push`**: única puerta hacia Expo Push. Toma las notificaciones pendientes, respeta las preferencias, manda en lotes, reintenta y borra los tokens que Expo da por muertos. La llama pg_cron; la service role queda en el servidor.
- **Panel, Avisos** (Jefe y admin de sede): escribir un aviso (título y texto) y mandarlo a un segmento: toda la cadena o una sede, con todos los socios o solo los socios en riesgo (reutiliza el cálculo de C-42 en el momento de enviar). Historial de avisos con la cantidad de destinatarios. Límites de largo y de cantidad por día.
- **Push de comentarios del entrenador**: lo que C-37 dejó para C-43. El comentario nuevo llega como push si el socio lo tiene encendido.
- **Recordatorios** (app): recordatorio de entrenar (días y hora) y de registrar comidas (horarios). Se programan en el teléfono, funcionan sin conexión y no salen del dispositivo. Apagados por defecto.
- **Resumen semanal**: los lunes a las 9 de la zona de la cadena, cada socio con actividad la semana anterior recibe "Tu semana está lista". La pantalla del resumen muestra entrenamientos, volumen, y promedio de kcal y proteínas contra su meta. Los números se calculan al abrirla y solo para el propio socio; no viajan en la push ni se guardan.
- **Datos del titular**: la exportación y el borrado de cuenta (C-25) suman dispositivos, preferencias y notificaciones.
- Fuera de alcance: push del análisis de fotos con IA (C-28/C-29), avisos de la plataforma a todas las cadenas (C-44), avisos del entrenador (PA-14, ver decisión 3), emails o SMS, notificaciones web en el panel, programar avisos a futuro.

## Capabilities

### New Capabilities
- `notificaciones-push`: dispositivos, preferencias por socio, entrega por `enviar-push` y la pantalla Notificaciones de la app.
- `avisos-del-gimnasio`: avisos segmentados desde el panel, quién los manda, a quién llegan y sus límites.
- `recordatorios`: recordatorios locales de entrenar y de registrar comidas.
- `resumen-semanal`: cuándo se avisa, qué muestra y quién puede verlo.

### Modified Capabilities
- `panel-del-gimnasio`: la sección Avisos pasa a estar disponible ("Navegación por rol").
- `datos-del-titular`: la exportación y el borrado incluyen notificaciones (requisito nuevo).

## Impact

- **Base**: una migración con `dispositivo_push`, `preferencia_notificacion`, `aviso` y `notificacion`, todas con RLS y pgTAP de cruce entre cadenas y roles; RPC para registrar el dispositivo, guardar preferencias, crear avisos, leer notificaciones y calcular el resumen; un trigger en `comentario`; dos tareas de pg_cron (entrega cada minuto y resumen cada hora, que solo actúa en las cadenas donde es lunes a las 9). Actualiza `440_matriz_acceso` y `borrar_datos_titular`.
- **Edge Functions**: `enviar-push` nueva, con `EXPO_ACCESS_TOKEN` y la clave de tarea en Vault, como `limpiar-exportaciones`. Tests con Vitest y Expo simulado.
- **App** (`apps/mobile`): registro del token, pantallas Notificaciones, Preferencias de notificaciones, Recordatorios y Resumen de la semana; apertura desde la push. `expo-notifications` ya está instalado (C-15).
- **Panel** (`apps/web`): ruta `avisos` con formulario, vista previa del alcance e historial.
- **`packages/shared`**: esquemas Zod, armado de recordatorios y cálculo de presentación del resumen, con tests.
- **Governance**: ALTO (datos personales, tokens de dispositivo y un servicio externo). Visual: mockups aprobados antes de `apply`.
- Resuelve PA-14 en lo que toca a avisos, según la decisión 3.
