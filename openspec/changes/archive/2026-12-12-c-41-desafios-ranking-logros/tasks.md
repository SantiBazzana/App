# Tasks

## 0. Gates (antes de escribir código)

- [x] 0.1 El usuario aprobó la propuesta y las 9 decisiones de `design.md` con las opciones recomendadas (2026-12-12)
- [x] 0.2 El usuario aprobó los mockups (2026-12-12): `mockups/panel.html`, `mockups/app.html` y `mockups/previews/` son criterio de aceptación de los grupos 3, 4 y 5

## 1. Base de datos (TDD con pgTAP contra Supabase local)

- [x] 1.1 Tablas, tipos, catálogo y RLS (D1, D6): test en rojo `520_desafios_datos.test.sql` (checks de duración, objetivo y ejercicio; nadie escribe directo) y después la migración; verificar que pasa junto con `001_rls_en_todas_las_tablas`
- [x] 1.2 Progreso (D2, D3): `525_desafios_progreso.test.sql` con los tres tipos, dos entrenamientos el mismo día, borde de día y de año en la zona de la cadena, entrenamiento vacío, borrado, otra cadena, llegada tardía y cierre; verificar que pasa
- [x] 1.3 RPC de la app (D6, D7): `530_desafios_app.test.sql` con sumarse, alias en uso o inválido, salir, ranking con empates y puesto mayor que 50, no participante, sin ranking, socio de baja, otra cadena y cadena suspendida; verificar que el ranking no tiene ninguna columna que identifique a la persona
- [x] 1.4 RPC del panel: `535_desafios_panel.test.sql` con Jefe, admin de sede, entrenador, socio y admin de otra cadena; campos bloqueados, borrado y alias oculto; verificar que pasa
- [x] 1.5 Logros (D4): `540_logros.test.sql` con cada métrica y umbral, primera vez en un ejercicio, reintento, conservar después de borrar, por cadena, historial anterior y lectura solo del titular; verificar que pasa
- [x] 1.6 Enganche en `sync_entrenamiento` (D5): test de que una falla forzada en desafíos no pierde el entrenamiento y de que `logrosNuevos` se repite en un reintento; verificar que `225` a `250` siguen en verde
- [x] 1.7 Datos del titular: sumar `participacion_desafio` y `logro_usuario` a exportar y borrar, a la cobertura de `400` y a la matriz `440`; verificar `400`, `440` y `455` en verde
- [x] 1.8 Medir la sincronización con 500 entrenamientos y 3 desafíos (menos de 50 ms agregados) y regenerar los tipos; verificar que la suite pgTAP completa pasa
- [x] 1.9 Actualizar la KB (modelo de datos, RBAC de desafíos, RN-GI-03 y RN-MO-01 con las reglas nuevas, excepción de la regla 6 si se aprueba, en `CLAUDE.md` y `AGENTS.md`); verificar que las dos copias quedan iguales

## 2. Dominio compartido

- [x] 2.1 Enums de tipo de desafío y claves de logro, y esquemas Zod del desafío, el alias y las respuestas de las RPC, con tests de Vitest, incluido el que compara los enums con la base; verificar que pasan

## 3. Panel (`apps/web`)

- [x] 3.1 Listado con En curso, Próximos y Terminados, estado vacío y sección disponible (mockups 1 y 2); verificar con tests de acceso por rol y 403 para el entrenador
- [x] 3.2 Crear y editar con errores por campo y campos bloqueados (mockups 3, 3b y 4); verificar con Vitest contra Supabase local
- [x] 3.3 Detalle con números y ranking paginado, sin ranking, resultado final, ocultar alias y borrar (mockups 5 a 9); verificar con Vitest que la página no contiene nombres de socios
- [x] 3.4 e2e `panel-desafios.spec.ts`: crear, ver el ranking con alias, ocultar uno y borrar; verificar que pasa en Playwright

## 4. App: desafíos (`apps/mobile`)

- [x] 4.1 Datos y caché por persona y cadena, sin conexión, e invalidación al sincronizar; verificar con Jest
- [x] 4.2 Lista, detalle, hoja de alias, ranking, salir y resultado final (mockups 2 a 8, 12 y 13); verificar con RNTL cada estado, alias en uso, puesto mayor que 50 y kilos en libras
- [x] 4.3 Tarjeta en Inicio y fila en Perfil (mockups 1 y 11); verificar con RNTL que no aparece sin desafíos en curso

## 5. App: logros (`apps/mobile`)

- [x] 5.1 Pantalla Logros con ganados y avance, también sin conexión (mockup 9), y fila en Perfil; verificar con RNTL
- [x] 5.2 Logros en el resumen, con "reducir movimiento", y tarjeta en Inicio hasta verlos (mockups 1 y 10); verificar con RNTL que no se anuncian dos veces

## 6. Integración

- [x] 6.1 Lint, typecheck, tests y build de todo el monorepo, pgTAP y e2e; verificar que todo está en verde
- [x] 6.2 Comparar cada pantalla con su mockup aprobado a 390×844 y 1440×900, con capturas en `mockups/verify/`; registrar `Visual verify` en `design.md`

## Workflow follow-up

- Archivar el change y marcar C-41 en `CHANGES.md`, con pedido explícito del usuario.
