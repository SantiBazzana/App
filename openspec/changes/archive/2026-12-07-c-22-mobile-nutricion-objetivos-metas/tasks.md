## 0. Antes de apply

- [x] 0.1 Mockup aprobado por el usuario (`mockups/`, design system rev. 1) y decisiones D1 y D3 registradas en `design.md`
- [x] 0.2 Revisión del diseño por el usuario (governance ALTO: datos de salud y menores)

## 1. Shared (TDD: tests primero)

- [x] 1.1 Test y función `metaDelDia(metas, fecha, huboEntreno)` en `packages/shared/src/nutricion/` (escenarios de "Meta vigente de un día")
- [x] 1.2 Test y función `kcalDeMacros` y umbral de diferencia del 5 % (escenarios de "Kcal que suman los macros" y "Aviso de macros que no suman")
- [x] 1.3 Esquemas Zod del cuestionario (sexo, fecha de nacimiento, altura 100–250 cm, peso, actividad, objetivo) y de la edición (kcal 500–10 000, macros 0–1 000 g, agua 0–10 000 ml), con tests de bordes
- [x] 1.4 Armado de `parametros` del cálculo (`pesoKg`, `nivelActividad`, `edad`, `sexo`, `alturaCm`, `version`) con test; exportar todo desde `@app/shared`

## 2. Base de datos (TDD con pgTAP contra la Supabase local)

- [x] 2.1 Test pgTAP de `guardar_metas_nutricionales` con los escenarios de "Guardado de la configuración completa de un día": mismo día, historial, menor con bajar grasa (sin cambios en el perfil), sin consentimiento, otra cadena, fecha de nacimiento ya cargada y origen profesional
- [x] 2.2 Migración con la función (`security invoker`, `search_path = ''`, transacción única) y `grant execute` solo a `authenticated`
- [x] 2.3 Regenerar `database.types.ts` y correr `supabase test db` completo

## 3. Datos en la app

- [x] 3.1 `estado/metas.ts`: `useMetas` (configuración vigente de la cadena activa) y `useGuardarMetas` (RPC, invalidación, error sin conexión y códigos de error a texto)
- [x] 3.2 Lectura local de "¿hubo entrenamiento hoy?" en `offline/` (terminado, no borrado, inicio en la fecha local; incluye pendientes), con test

## 4. Pantallas (según el mockup aprobado)

- [x] 4.1 Nutrición: "Configurar mis objetivos" habilitado con consentimiento; tarjeta "Tus metas de hoy" con tipo de día y "Editar metas"
- [x] 4.2 Cuestionario `nutricion/objetivos` (forma según D1): datos tomados del perfil, fecha de nacimiento solo lectura si existe, peso en la unidad del socio, "Bajar grasa" deshabilitado para menores con el motivo
- [x] 4.3 "Tus metas" `nutricion/metas`: resultado editable, agua opcional, suma de macros con aviso, metas distintas por tipo de día (inicio según D3), "Restablecer los valores calculados", aviso de valores orientativos y guardado
- [x] 4.4 Textos en `i18n/es-AR.ts` (voseo) y etiquetas de dominio desde `@app/shared`; solo tokens del design system
- [x] 4.5 Tests RNTL de los escenarios de `objetivos-nutricionales-en-la-app` (sin consentimiento, menor, libras, límites, aviso de macros, metas distintas, sin conexión, meta de hoy entreno/descanso)

## 5. Verificación

- [x] 5.1 `pnpm lint`, `pnpm typecheck`, `pnpm test` y `supabase test db` en verde
- [x] 5.2 Verificación visual contra el mockup en Expo web (390 × 844 y 1440 × 900), con capturas en `mockups/verify/` y consola sin errores
- [x] 5.3 Prueba manual en el teléfono con Expo Go: cuestionario, guardado y meta de hoy antes y después de guardar un entrenamiento
- [x] 5.4 Marcar C-22 en `CHANGES.md` y actualizar la nota de C-08 (envío real con Resend probado el 2026-12-06)
