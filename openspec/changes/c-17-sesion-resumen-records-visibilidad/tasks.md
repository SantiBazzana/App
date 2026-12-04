> Decisiones del usuario (2026-12-04): D2-A (resumen editable después de guardar), D3-A (récords confirmados por el servidor) y preferencia en Perfil → Privacidad.
> Acceptance: mockups en `mockups/index.html` y capturas en `mockups/previews/` (aprobados el 2026-12-04 por el usuario).

## 1. Base de datos: preferencia de visibilidad por defecto

- [x] 1.1 Test pgTAP primero, `supabase/tests/290_visibilidad_por_defecto.test.sql`. Verifica:
  - el default es `false`;
  - el socio cambia la suya;
  - otro socio de la misma cadena no la ve ni la cambia;
  - otra cadena no la ve;
  - admin y entrenador no la cambian.

  Verificación: `supabase test db` en rojo.
- [x] 1.2 Migración `supabase/migrations/20261211120000_visibilidad_por_defecto.sql`: columna `entrenos_visibles_entrenador` y `grant update` de columna. Verificación: `supabase db reset` + `supabase test db` en verde, sin regresiones en `020_perfil`.
- [x] 1.3 Regenerar `packages/shared` `database.types.ts`. Verificación: `pnpm -w typecheck` en verde.

## 2. Shared: resumen del entrenamiento

- [x] 2.1 Tests Vitest de `resumenDeEntrenamiento` primero. Casos:
  - calentamiento y series sin marcar excluidos (1.920 kg, 3 series);
  - peso corporal sin peso registrado: informa series excluidas;
  - duración desde inicio y fin;
  - músculos ordenados con secundario 0,5;
  - ejercicio sin músculos.

  Verificación: `pnpm --filter @app/shared test` en rojo.
- [x] 2.2 Implementar `packages/shared/src/entrenamiento/resumen.ts` componiendo `serieCuenta`, `volumenEntrenamiento` y `distribucionMuscular`, sin fórmulas nuevas, y exportarlo. Verificación: tests de shared en verde.

## 3. Móvil: datos sin conexión

- [x] 3.1 Caché de catálogo con `musculosSecundarios` (default `[]` para datos viejos). Verificación: test en `cache-catalogo.test.ts`, que guarda y lee secundarios y lee un dato viejo sin el campo.
- [x] 3.2 Preferencia `entrenosVisibles` en `PreferenciasProvider`: lectura, caché en AsyncStorage y escritura a `perfil_cadena`. Verificación: test del provider con el cliente mockeado, incluido sin conexión.
- [x] 3.3 `visibilidadInicial(consentimientos, preferencias)` en `src/lib/resumen.ts`. Casos:
  - consentimiento vigente con la preferencia activada → visible;
  - con la preferencia apagada → privado;
  - sin consentimiento → privado;
  - con consentimiento retirado → privado;
  - con la caché vacía → privado.

  Verificación: tests unitarios.

## 4. Móvil: terminar y pantalla de resumen

- [x] 4.1 `sesion/index.tsx`: al confirmar "Terminar", llamar a `terminar` con la visibilidad inicial y hacer `replace` a `sesion/resumen?id=…`. Verificación: test en `sesion.test.tsx` que espera la pantalla de resumen y `visible_entrenador` en la base local, más una regresión de "nada marcado".
- [x] 4.2 Pantalla `sesion/resumen.tsx` con las métricas (duración, volumen en la unidad del socio, series, músculos y la nota de peso corporal). Verificación: test RNTL con los escenarios de la spec "Qué cuenta en el resumen" y "Músculos trabajados", también sin conexión.
- [x] 4.3 Título editable (máx. 120, `MAX_TITULO_ENTRENAMIENTO`) que se guarda al instante con `editarEntrenamiento`. Verificación: test que cambia el título, sale sin "Listo" y lo encuentra en la base local.
- [x] 4.4 Foto: elegir de la galería o sacar con la cámara, cambiar o quitar, usando `adjuntarFoto` / `quitarFoto` (calidad 0,7, lado máx. 1600). Verificación: test con `expo-image-picker` mockeado y foto pendiente de subir sin conexión.
- [x] 4.5 Control de visibilidad:
  - deshabilitado sin consentimiento, con explicación y acceso a Privacidad;
  - con consentimiento, cambia `visible_entrenador`.

  Verificación: tests de los 4 escenarios de la spec.
- [x] 4.6 "Listo", el gesto atrás y el botón atrás de Android vuelven a la pestaña de origen, y la barra de sesión en curso desaparece. Verificación: test de navegación.
- [x] 4.7 Textos en `i18n/es-AR.ts` (voseo, sin plurales con número fijo) y sin colores ni medidas fuera de los tokens. Verificación: `pnpm lint` + revisión del diff.

## 5. Móvil: récords y celebración

- [x] 5.1 Lista de récords nuevos desde `recordsNuevos`, con el nombre del ejercicio y el valor en la unidad del socio. Mientras no sincronizó, muestra "Los récords se calculan al sincronizar". Verificación: tests con el servidor falso, sin conexión y después de sincronizar con el resumen abierto.
- [x] 5.2 Celebración una sola vez por entrenamiento (animación breve + háptico). Con "reducir movimiento", un cambio de opacidad. Verificación: tests con `AccessibilityInfo` mockeado y con `expo-haptics` llamado una vez.
- [x] 5.3 Regresión: un calentamiento más pesado que el récord no muestra récord (con el servidor real en `sincronizador.integracion.ts`). Verificación: test de integración en verde.

## 6. Perfil: preferencia de visibilidad por defecto

- [x] 6.1 Opción "Mis entrenamientos visibles para mi entrenador por defecto" en Perfil → Privacidad, debajo de los consentimientos, deshabilitada sin consentimiento, con acceso a Privacidad. Verificación: tests RNTL de los escenarios de la spec de apariencia-y-preferencias.

## 7. Verificación

- [x] 7.1 Suite completa: `pnpm -w typecheck`, `pnpm -w lint`, `pnpm -w test`, `supabase test db`. Verificación: todo en verde, con salidas citadas.
- [x] 7.2 Verificación visual contra los mockups aprobados a 390x844 y 1440x900 (web con Expo), con capturas en `mockups/verify/`. Verificación: informe de diferencias por prioridad en design.md.
  Resultado (2026-12-04): typecheck, lint y test en verde (4 de 4 tareas de turbo; móvil 37 suites y 390 tests, sesión 50/50); `supabase test db` 32 archivos, 673 tests, PASS; integración del sincronizador 2/2.
  Resultado 7.2: ver `## UI Mockups` en design.md (diferencias menores; dos arreglos hechos durante verify).
- [x] 7.3 Prueba en el iPhone con Expo Go: terminar con conexión (récord celebrado) y sin conexión (récords al volver), foto con la cámara y visibilidad. Verificación: resultado anotado acá.
  Resultado (2026-12-04, el usuario en su iPhone con Expo Go, contra la Supabase local): todo anduvo.

## Workflow follow-up

- Commit `feat(c-17): …` en `change/c-17-sesion-resumen-records-visibilidad`, PR, merge.
- Archivar (`openspec archive`) en `change/c-17-archive`, y marcar C-17 `[x]` en CHANGES.md y US-032 en la KB.
