# Tasks

> Antes de `apply`: plan aprobado (decisiones 1 a 10 de `design.md`) y mockups aprobados (`mockups/`, design system rev. 1). TDD: cada RPC, función y cálculo empieza por su test en rojo.

## 1. Base de datos (pgTAP primero)

- [x] 1.1 Tests `560_notificaciones_datos.test.sql`: RLS de `dispositivo_push`, `preferencia_notificacion`, `aviso` y `notificacion` (socio propio, otro socio, otra cadena, entrenador, admin de sede, Jefe, superadmin) y alta en `_matriz.psql` / `440_matriz_acceso`
- [x] 1.2 Migración `20261231120000_notificaciones.sql`: tipos, tablas, índices (incluido el único de resumen por semana), RLS y grants
- [x] 1.3 Tests y RPC `registrar_dispositivo`, `quitar_dispositivo`, `guardar_preferencias_notificacion`, `mis_notificaciones`, `marcar_notificacion_leida`
- [x] 1.4 Tests y RPC `alcance_de_aviso` y `crear_aviso`: segmentos (cadena, sede, en riesgo), alcance por rol, límite diario en la zona de la cadena, largo, cadena suspendida, preferencia apagada → `omitida`
- [x] 1.5 Tests y trigger en `comentario`: notificación al socio, sin texto; editar no crea otra
- [x] 1.6 Tests y `privado.crear_resumenes()`: lunes 9:00 por zona, solo con actividad, idempotente, cadena suspendida
- [x] 1.7 Tests y `mi_resumen_semanal`: atado a `auth.uid()`, consentimiento de nutrición, promedio sobre días registrados, meta vigente; el staff no obtiene datos de socios; el cuerpo no se expone a otros roles
- [x] 1.8 Tests y RPC de servicio `push_pendientes` / `push_registrar_resultado` (solo service role, `skip locked`, reintentos, borrado de token)
- [x] 1.9 `borrar_datos_titular` y exportación incluyen las tablas nuevas (`400_datos_del_titular`)
- [x] 1.10 `cron.schedule` de entrega (cada minuto) y resumen (cada hora) con la clave en Vault; sin secretos no hacen nada
- [x] 1.11 Medición: aviso a 5.000 socios y `crear_resumenes` con 5.000 socios; registrar tiempos en `design.md`

## 2. `packages/shared` (Vitest primero)

- [x] 2.1 Esquemas Zod de aviso, notificación, preferencias y resumen
- [x] 2.2 Armado de la agenda de recordatorios (días, horas, cancelar el día entrenado)
- [x] 2.3 Presentación del resumen (diferencia contra meta y contra la semana anterior)
- [x] 2.4 Textos de las push por tipo (sin datos sensibles) y límites de largo

## 3. Edge Function `enviar-push`

- [x] 3.1 Tests con Expo simulado: lotes de 100, preferencias, `DeviceNotRegistered`, error temporal, recibos, clave de tarea inválida
- [x] 3.2 Implementación con `EXPO_ACCESS_TOKEN` y la clave de Vault; `.env.example` y `despliegue` actualizados

## 4. App móvil (Jest + RNTL)

- [x] 4.1 Registro y baja del token; pedido de permiso en el momento indicado
- [x] 4.2 Pantalla Notificaciones, contador en Inicio y apertura desde la push
- [x] 4.3 Preferencias de notificaciones en Perfil
- [x] 4.4 Recordatorios (programación local, cancelación al terminar un entrenamiento, permiso denegado)
- [x] 4.5 Resumen de la semana, con semanas anteriores
- [x] 4.6 Textos en `es-AR.ts` y tokens del design system

## 5. Panel web

- [x] 5.1 Ruta `avisos`: formulario, vista previa, destinatarios, confirmación, límite del día e historial (Jefe y admin de sede)
- [x] 5.2 Navegación: Avisos disponible; fuera de la navegación del entrenador (según decisión 3)
- [x] 5.3 Botón "Mandar un aviso" en Métricas → Socios en riesgo
- [x] 5.4 Tests de guarda por sección y de acciones; textos i18n

## 6. Cierre

- [x] 6.1 KB: PA-14 (avisos del entrenador), Flujo 8, US-076/081/082 y modelo de datos al día
- [x] 6.2 `pnpm` lint, typecheck y tests de todo el monorepo; `supabase test db`
- [x] 6.3 Verificación visual contra los mockups (390×844 y 1440×900) y registro en `design.md`
