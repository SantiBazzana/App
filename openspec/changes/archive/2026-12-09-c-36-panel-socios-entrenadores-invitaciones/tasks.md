> Acceptance: mockups aprobados en `mockups/` (capturas en `mockups/previews/`). Cada pantalla implementada se compara con su mockup en la verificación (D10, sección 8). Governance ALTO: no se escribe la migración hasta aprobar el plan y los mockups.

## 1. Base de datos (pgTAP primero, contra Supabase local)

- [x] 1.1 Tests rojos `supabase/tests/470_socios_panel.test.sql`. Cubren `socios_de_mi_alcance` (jefe, admin de Centro con socios activos y en baja, entrenador y socio con `SIN_PERMISO`, otra cadena, sin columnas de nutrición) y `dar_de_baja_socio` (datos intactos, fuera de alcance, a sí mismo, staff).
- [x] 1.2 Tests rojos `475_alta_masiva_staff.test.sql`. Cubren `puede_invitar_socios`, `alta_masiva` del admin con una fila fuera de alcance, `lotes_de_alta`/`invitaciones_del_lote` por rol, `revocar_invitacion`, `registrar_envios`/`preparar_reenvio` del staff y `lote_alta_select`.
- [x] 1.3 Tests rojos `485_equipo_panel.test.sql`. Cubren `equipo_de_mi_alcance` por rol y `sumar_al_equipo` (cuenta existente, `CUENTA_INEXISTENTE`, admin que suma admin, otra cadena, sede cerrada).
- [x] 1.4 Migración `20261224120000_panel_socios_equipo.sql` (design D2–D7 y Migration Plan). Verifica: `pnpm test:db` en verde, incluidos 340, 350, 440 y 455 actualizados.
- [x] 1.5 Regenerar `packages/shared/src/database.types.ts` y actualizar los llamadores de `crear_invitacion`. Verifica: `pnpm turbo run typecheck`.

## 2. Lógica compartida de invitaciones (TDD)

- [x] 2.1 Extraer de `lib/plataforma/servicio.ts` la lógica de revisar, confirmar, enviar, reenviar y estado a `lib/invitaciones/`, sin acoplarla al superadmin. Verifica: los tests de unidad e integración de C-08 siguen en verde.
- [x] 2.2 `lib/panel/socios.ts`, `equipo.ts` y `sedes.ts`: servicio del panel (filtros y paginación desde la URL, invitar por email o enlace, baja, código de mostrador (abrir, renovar cada 10 minutos, cerrar), sumar al equipo con la cuenta creada en el servidor, sedes). Verifica: Vitest de unidad y `*.integracion.test.ts` contra Supabase local por rol.

## 3. Socios

- [x] 3.1 `/panel/[cadena]/socios` con las pestañas Socios, Invitaciones, Altas masivas y Código de mostrador. Usa `exigirSeccion(…, "socios")` y la vista del entrenador en solo lectura.
- [x] 3.2 Acciones Invitar (email o enlace), Dar de baja (diálogo), Volver a invitar, Reenviar y Revocar, con `permisoDeSeccion`.
- [x] 3.3 `/socios/alta` y `/socios/lotes/[lote]`, reusando `AltaMasiva` y `PersonasDelLote` movidos a `componentes/invitaciones/`.
- [x] 3.4 Pestaña Código de mostrador: elegir sede, abrir, código grande y QR, tiempo restante, personas sumadas, renovación automática y Cerrar código.

## 4. Equipo y Sedes

- [x] 4.1 `/panel/[cadena]/equipo`: lista por rol y sede, Sumar al equipo, Sumar a otra sede, Quitar de una sede y Reenviar mail.
- [x] 4.2 `/panel/[cadena]/sedes`: lista con conteos, Crear, Editar y Cerrar (jefe), y Editar las suyas (admin de sede).
- [x] 4.3 `lib/panel/secciones.ts`: Socios, Equipo y Sedes pasan a `disponible: true`. Verifica: `secciones.test.ts`.

## 5. Componentes y textos

- [x] 5.1 `Pestanas`, `Paginacion`, `Busqueda`, `Dialogo`, `Qr` y `CopiarEnlace` en `componentes/panel/`, solo con tokens. Verifica: comparación con el mockup a 390 y 1440 px, sin scroll horizontal.
- [x] 5.2 Textos en `i18n/es-AR.ts` (voseo), errores de las RPC mapeados a mensajes y mails del staff en `packages/shared/src/mails/plantillas.ts` (con test).

## 6. Pruebas de punta a punta

- [x] 6.1 `e2e/panel/panel-socios.spec.ts`: la admin de Centro invita por email (mail en Mailpit) y da de baja a un socio; el jefe sube un CSV y ve el lote; abre y cierra el código de mostrador de Centro; suma a un entrenador; la entrenadora ve Socios sin acciones. Verifica: `pnpm --filter @app/e2e test:e2e:panel`.

## 7. Seed

- [x] 7.1 (No hizo falta: el seed ya tiene la sede cerrada Vieja, un socio de baja y las altas que crean las pruebas.) Si hace falta para la demo, sumar al seed datos ficticios (una sede extra, un socio de baja, un lote de ejemplo). Verifica: `pnpm db:reset` y `pnpm test:db`.

## 8. Verificación

- [x] 8.1 `pnpm turbo run lint typecheck test build`, `pnpm test:db` e integración web en verde.
- [x] 8.2 Verificación visual contra el mockup aprobado, a 390 × 844 y 1440 × 900, con capturas en `mockups/verify/` y sin errores de consola. Registrar `Visual verify` en `design.md`.

## Workflow follow-up

- `openspec archive c-36-panel-socios-entrenadores-invitaciones` y marcar C-36 `[x]` en `CHANGES.md`.
- Commit y PR solo cuando el usuario lo pida (`feat(c-36): …`).
