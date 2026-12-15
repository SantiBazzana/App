# Tasks

> Criterio de aceptación visual: mockups aprobados en `mockups/` (ver `design.md` § UI Mockups).

## 1. Dominio compartido (TDD)

- [x] 1.1 `normalizarCodigoBarras` en `packages/shared` (EAN-13, EAN-8, UPC-A, UPC-E, dígito verificador, forma canónica) con tests de Vitest de válidos, inválidos y equivalencias UPC/EAN (D2)
- [x] 1.2 `mapearProductoOpenFoodFacts` (nombre, marca, kcal desde kJ, sodio en mg, porción, categoría, completo/incompleto) con tests sobre respuestas reales guardadas como fixtures (D5)
- [x] 1.3 Zod de la respuesta de la Edge Function y textos en `es-AR` (escáner, resultados, errores, atribución, plataforma); `pnpm --filter @app/shared test` en verde

## 2. Base de datos (pgTAP primero)

- [x] 2.1 Tests pgTAP: código en alimento propio (canónico, único activo por socio y cadena, inválido), `buscar_por_codigo_barras` (propio antes que global, verificado antes que no verificado, sin propios ajenos ni de otra cadena, borrados no), guardado de Open Food Facts solo con service role e idempotente, tope 30/10 min y limpieza, métricas y lista k ≥ 3 solo para superadmin
- [x] 2.2 Migración: `codigo_barras` en `guardar_alimento_personal` y `admin_plataforma_guardar_alimento`, índice único parcial, `buscar_por_codigo_barras`, `guardar_alimento_open_food_facts`, `consulta_codigo_barras` + `registrar_consulta_codigo_barras` + job de limpieza, `metrica_codigo_barras` + suma, `admin_plataforma_metricas_codigo_barras` y `admin_plataforma_codigos_pendientes`; RLS forzada en las tablas nuevas; `pnpm test:db` en verde
- [x] 2.3 `pnpm db:types` y revisar que `database.types.ts` compile

## 3. Edge Function

- [x] 3.1 `buscar-codigo-barras` con tests de Vitest (fetch simulado): completo guarda y devuelve, incompleto no guarda, 404, timeout → `no_disponible`, tope → `DEMASIADAS_CONSULTAS`, código inválido, sin sesión; `pnpm test:funciones` en verde
- [x] 3.2 `OFF_USER_AGENT` documentada en `knowledge-base/08_arquitectura_propuesta.md` y en `docs/edge-functions.md`, y `OFF_MODO = "simulado"` en `supabase/config.toml`. **Pendiente del usuario**: agregar `OFF_USER_AGENT=` a `.env.example` (una regla de permisos me impide leerlo y editarlo)

## 4. App móvil

- [x] 4.1 `EscanerQr` acepta `tipos`; pantalla `/nutricion/escanear` con linterna, escribir código y estados de permiso (mockups 2–4); test con RNTL
- [x] 4.2 Botón «Escanear código» en Agregar y aviso sin conexión (mockup 1); flujo encontrado → detalle del alimento con atribución (mockups 5–6)
- [x] 4.3 Flujo incompleto/no encontrado → «Crear alimento» precargado con código fijo (mockups 7–8); guardar con código y volver al momento; tests
- [x] 4.4 Errores: código inválido, tope y Open Food Facts caído (mockup 9); tests

## 5. Panel de la plataforma

- [x] 5.1 Campo de código de barras en crear/editar alimento global y filtro por fuente Open Food Facts
- [x] 5.2 Página `/plataforma/codigos-de-barras` con métricas de 30 días y códigos pendientes; «Crear alimento global» precargado (mockups 10–11); e2e de Playwright

## 6. Verificación y documentación

- [x] 6.1 `pnpm test`, `test:db`, `test:funciones`, lint y typecheck en verde; capturas a 390×844 y 1440×900 comparadas con los mockups en `mockups/verify/`
- [x] 6.2 Actualizar KB (modelo de datos, RN-AL-02, integraciones, US-110) y `CHANGES.md`

## Workflow follow-up

- Probar en el teléfono con productos reales (marca grande completa, marca chica y uno inexistente).
- Revisión de la licencia ODbL en C-49.
- Change aparte: leer la tabla nutricional con IA cuando el producto no está (después de C-28b).
