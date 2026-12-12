# Tasks

## 0. Gates (antes de escribir código)

- [x] 0.1 El usuario aprobó la propuesta y las 8 decisiones de `design.md` con las opciones recomendadas (2026-12-12)
- [x] 0.2 El usuario aprobó el texto de privacidad de D10 (governance CRÍTICO, 2026-12-12)
- [x] 0.3 El usuario aprobó los mockups (2026-12-12): `mockups/panel.html` y `mockups/previews/` son criterio de aceptación del grupo 3

## 1. Base de datos (TDD con pgTAP contra Supabase local)

- [x] 1.1 Riesgo y umbral (D2, D4): test en rojo `545_socios_en_riesgo.test.sql` (límite de N días en la zona de la cadena, recién sumado, nunca entrenó, vuelve a entrenar, de baja, entrenamiento vacío o borrado, filtros, orden, paginación y cambio de umbral) y después la migración; verificar que pasa
- [x] 1.2 Permisos del riesgo: Jefe, admin de sede con una y dos sedes, entrenador, socio, superadmin, otra cadena, sede ajena y cadena suspendida; verificar que las columnas son exactamente las de D4 y que el umbral no se escribe directo en la tabla
- [x] 1.3 Métricas (D4, D6): test en rojo `550_metricas_del_gimnasio.test.sql` (semanas, borde de domingo a la noche (el de año no se puede sembrar con fechas relativas a hoy: lo cubre `date_trunc`), socio con dos sedes, staff que entrena, horarios, retención con cada escenario, cadena nueva) y después la función; verificar que pasa
- [x] 1.4 Privacidad de las métricas (D1, D5): menos de 5 socios, grupo de retención chico, claves exactas de la respuesta, sin nombres ni identificadores, igual resultado después de registrar comidas, y cuerpo de las funciones sin tablas de nutrición ni medidas; verificar que pasa junto con `440` y `455`
- [x] 1.5 Alta renovada al volver (D7): test en rojo en `100_canje.test.sql` y después el cambio en `aplicar_invitacion`; verificar que `050`, `100`, `350`, `470` y `475` siguen en verde
- [x] 1.6 Medir las dos lecturas con 5.000 socios y 300.000 entrenamientos (tope de 500 ms, D8) y regenerar los tipos; verificar que la suite pgTAP completa pasa
- [x] 1.7 Actualizar la KB (modelo de datos, RBAC, RN-GI-01 y RN-GI-02 con las definiciones, US-077 y Flujo 6 sin cron) y el scope de C-42 en `CHANGES.md`

## 2. Dominio compartido

- [x] 2.1 Esquemas Zod de las respuestas y del umbral, porcentajes, horario más usado y escala de calor, con tests de Vitest escritos primero; verificar que pasan
- [x] 2.2 Política de privacidad `2026-12-provisorio-2` (D10); verificar con tests que la app la vuelve a pedir a quien aceptó la anterior y que `/privacidad` la muestra

## 3. Panel (`apps/web`)

- [x] 3.1 Sección disponible, rutas, pestañas y guardas; verificar con tests de acceso por rol y 403 para el entrenador
- [x] 3.2 Uso: números destacados, semanas, horarios, retención, filtro por sede, cadena nueva y pocos socios (mockups 1 a 3); verificar con Vitest, incluida la tabla de cada gráfico
- [x] 3.3 Socios en riesgo: lista, filtros, paginación, vista del admin de sede y estados vacíos (mockups 4 a 6 y 8); verificar con Vitest contra Supabase local
- [x] 3.4 Diálogo del umbral con error (mockups 7 y 7b), solo para el Jefe; verificar que el admin de sede recibe `SIN_PERMISO` desde la acción
- [x] 3.5 e2e `panel-metricas.spec.ts`: el Jefe ve los números, abre la lista y cambia el umbral; la admin de sede ve solo lo suyo; verificar que pasa en Playwright

## 4. Integración

- [x] 4.1 Lint, typecheck, tests y build de todo el monorepo, pgTAP y e2e; verificar que todo está en verde
- [x] 4.2 Comparar cada pantalla con su mockup aprobado a 390×844 y 1440×900, con capturas en `mockups/verify/`; registrar `Visual verify` en `design.md`

## Workflow follow-up

- Archivar el change y marcar C-42 en `CHANGES.md`, con pedido explícito del usuario.
