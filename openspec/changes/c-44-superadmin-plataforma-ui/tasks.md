# Tasks

## 1. Base de datos (pgTAP primero)
- [x] 1.1 `supabase/tests/6xx_plataforma_ui.test.sql`: acceso de jefe, admin de sede, entrenador, socio y anónimo a cada RPC nueva (`SIN_PERMISO`) y filas de `accion_plataforma` por acción.
- [x] 1.2 Tests de IA: crear con y sin IA, encender y apagar, registro del cambio, `limite_ia_diario` ya no existe.
- [x] 1.3 Tests de estado y baja: `ESTADO_INVALIDO`, `CONFIRMACION_INVALIDA`, baja y reactivación, solo lectura de la cadena en baja y nada borrado, actualizar `060_suspension`.
- [x] 1.4 Tests de catálogo global: crear, editar y borrar ejercicios y alimentos, nombre repetido, rangos, borrado lógico con usos, importadores que omiten lo marcado.
- [x] 1.5 Tests de auditoría: totales sin identidades, historial por email exacto, búsqueda sin resultados, el registro no guarda el email, nadie escribe consentimientos.
- [x] 1.6 Migración `supabase/migrations/2027…_plataforma_ui.sql`: `ia_habilitada`, `editado_en_plataforma`, drop de `limite_ia_diario`, check de `accion_plataforma`, RPC de D1 a D4, importadores actualizados, `crear_cadena` sin plan. Actualizar `340_plataforma` y `440_matriz_acceso`.
- [x] 1.7 Regenerar `database.types.ts`.

## 2. `packages/shared` (Vitest primero)
- [x] 2.1 Constante `ANALISIS_IA_POR_SOCIO_DIA = 3` y esquemas Zod de ejercicio global, alimento global y búsqueda de consentimientos, con tests.

## 3. CLI
- [x] 3.1 `tools/crear-gimnasio.ts`: quitar `--plan`, sumar `--ia`; actualizar su test y su documentación.

## 4. Web, sección (plataforma)
- [x] 4.1 Servicio y acciones de servidor para cada RPC nueva (`lib/plataforma/servicio.ts`, `acciones.ts`), con tests de las acciones.
- [x] 4.2 Lista de cadenas: columna IA en lugar de plan, filtro "Mostrar bajas".
- [x] 4.3 Detalle de cadena: bloque "Análisis con IA", zona "Dar de baja", reactivar; quitar el selector de plan de `FormMarca` y `FormNuevaCadena`; interruptor de IA en el alta.
- [x] 4.4 Pantallas Ejercicios y Alimentos (tabla, búsqueda, diálogos de alta y edición, borrado, verificar).
- [x] 4.5 Pantalla Consentimientos (totales y búsqueda de una persona) y navegación lateral nueva.
- [x] 4.6 Textos en `textos.plataforma` y estilos con tokens de `design-system/`.
- [x] 4.7 Playwright: flujo de superadmin por cada pantalla y 403 de un Jefe.

## 5. Cierre
- [x] 5.1 Verificación visual contra los mockups (390×844 y 1440×900) y capturas en `mockups/verify/`.
- [x] 5.2 Typecheck, lint, Vitest, pgTAP y Playwright completos.
- [x] 5.3 Marcar PA-18 resuelta en la KB, nota para C-27 (tope 3, interruptor por cadena) y `CHANGES.md`.
