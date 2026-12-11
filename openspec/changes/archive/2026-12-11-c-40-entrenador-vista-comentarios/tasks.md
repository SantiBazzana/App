## 0. Gates (antes de escribir código)

- [x] 0.1 Aprobación explícita del usuario de esta propuesta (governance CRÍTICO): aprobada el 2026-12-11 con las 7 decisiones recomendadas (ver `design.md`, Decisiones aprobadas)
- [x] 0.2 Mockups en `mockups/` con el design system rev. 1, renderizados a 1440×900 y 390×844, y `Approval: approved` en `design.md` (aprobados el 2026-12-11; son criterio de aceptación de las secciones 3 y 4: `mockups/panel.html`, `mockups/app.html` y `mockups/previews/`)

## 1. Base de datos (TDD con pgTAP contra Supabase local)

- [x] 1.1 Tests en rojo `510_entrenador_vista.test.sql`: entrenador de otra sede, de otra cadena, sin consentimiento, con consentimiento retirado, de baja, con socio de baja, con entrenamiento no visible, borrado o en curso no ve entrenamiento, ejercicios, series ni comentarios; volver a dar el consentimiento devuelve el acceso; el admin y el jefe sin rol de entrenador no ven nada
- [x] 1.2 Tests en rojo `515_comentarios_entrenador.test.sql`: no comenta lo propio, no edita ni borra comentarios ajenos, no comenta con la cadena suspendida, lectura solo del socio, edición vuelve a no leído, el socio sigue viendo comentarios de un entrenador de baja con su nombre, el entrenador no ve `comentario_lectura`
- [x] 1.3 Fila `comentario_lectura` en la matriz `440_matriz_acceso` (nadie más que el titular la ve, nadie la escribe); entrenador × `record_personal` y nutrición ya los cubren las filas existentes, y `455_seguridad_funciones` revisa solo todas las funciones nuevas (sin `anon`, `search_path` vacío)
- [x] 1.4 Migración: `create or replace` de `privado.puede_ver_entrenamiento_fila`, `privado.puede_comentar` y `privado.entrenador_ve_ejercicio` (D4)
- [x] 1.5 Migración: tabla `comentario_lectura` con RLS forzada, trigger de edición y RPC `marcar_comentarios_leidos` (D5)
- [x] 1.6 Migración: RPC `resumen_socio_entrenador`, `entrenamientos_visibles_de_socio`, `ejercicios_visibles_de_socio`, `series_visibles_de_ejercicio` (D1), `comentarios_de_entrenamiento`, `mis_comentarios` y `comentarios_no_leidos` (D6), con grants explícitos
- [x] 1.7 `socios_visibles_entrenador` devuelve la fecha del último entrenamiento visible y la cantidad de las últimas 4 semanas, y ordena por la fecha
- [x] 1.8 Tests en verde (58 archivos, 1480 tests), índices existentes revisados para las RPC nuevas y tipos regenerados (`supabase gen types`)

## 2. Dominio compartido

- [x] 2.1 Esquema Zod del comentario (texto recortado, 1 a 1000) y de las respuestas de las RPC nuevas en `packages/shared`, con tests
- [x] 2.2 Función de progreso por ejercicio sobre series crudas (1RM con Epley y mejor peso por sesión) reutilizando los cálculos existentes, con tests

## 3. Panel (`apps/web`)

- [x] 3.1 Lista de Socios del entrenador con último entrenamiento visible y enlace a la ficha
- [x] 3.2 Ruta `/panel/[cadena]/socios/[socio]`: ficha con Actividad (12 semanas, lista paginada) y Progreso (selector de ejercicio, gráfico Recharts, mejores valores), estados vacío, carga, error y "no comparte"
- [x] 3.3 Ruta `/panel/[cadena]/socios/[socio]/entrenamientos/[id]`: ejercicios, superseries, series según tipo, notas, sin foto; "ya no está disponible" si se ocultó
- [x] 3.4 Comentarios en el detalle: lista, escribir, editar y borrar los propios con confirmación; server actions con Zod y errores traducidos
- [x] 3.5 Textos en `apps/web/src/i18n` (es-AR, voseo) y solo tokens del design system
- [x] 3.6 Tests de integración (Vitest contra Supabase local) de las lecturas y acciones; e2e Playwright: la entrenadora abre una ficha, comenta, el socio retira el consentimiento y la ficha deja de mostrarse

## 4. App (`apps/mobile`)

- [x] 4.1 Tarjeta "Tu entrenador te comentó" en Inicio con no leídos
- [x] 4.2 Pantalla "Comentarios de tu entrenador" con paginado, marca de nuevo, editado, estado vacío y sin conexión; marca leídos al abrir con red
- [x] 4.3 Entrada en Perfil con indicador de no leídos
- [x] 4.4 Textos en `apps/mobile/src/i18n/es-AR.ts` y tokens
- [x] 4.5 Tests con Jest + RNTL de la tarjeta, la pantalla y el marcado de leídos

## 5. Verificación y cierre

- [x] 5.1 `pnpm` lint, typecheck y tests de todo el monorepo; pgTAP completo
- [x] 5.2 Comparación visual con los mockups aprobados (capturas en `mockups/verify/`)
- [x] 5.3 Actualizar la KB: RBAC (comentarios CRUD propios, medidas sin acceso del entrenador), `04_modelo_de_datos.md` (`comentario_lectura`) y el alcance de C-40 en `CHANGES.md`
