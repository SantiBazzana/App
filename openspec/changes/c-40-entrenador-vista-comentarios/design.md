# Design

## Context

Ver `proposal.md` (Why). Lo que ya existe y condiciona el diseño:

- C-14 (`20261209120000_entrenamientos.sql`, sección 5) dejó la RLS de lectura: `privado.puede_ver_entrenamiento_fila` (socio dueño o entrenador con `visible_entrenador` y `privado.es_entrenador_de`), su derivación a `ejercicio_de_entrenamiento`, `serie_registrada` y `comentario`, y las políticas de escritura de `comentario` con `privado.puede_comentar`. `record_personal` ya es solo del titular. Nadie escribe en las tablas de entrenamiento salvo `sync_entrenamiento`; `comentario` sí acepta insert/update/delete directos con grants por columna.
- `privado.es_entrenador_de` (C-06) consulta el consentimiento vigente y una sede activa en común entre membresías activas: el corte inmediato de RN-CO-03 ya se cumple por construcción, porque nada se cachea.
- `public.socios_visibles_entrenador` (C-36) arma la lista de Socios del entrenador y ya excluye a la persona misma.
- El bucket de fotos de entrenamiento ya niega al entrenador (`260_fotos_entreno`).
- No existe `medida_corporal` ni infraestructura de push (llega en C-43). La app no tiene pantalla de historial de entrenamientos.

Huecos encontrados al revisar la RLS de C-14:

1. `privado.puede_comentar` no excluye al propio autor: una entrenadora que es socia de su sede y comparte podría comentar sus propios entrenamientos.
2. La rama del entrenador no exige `fin is not null`: con "visible por defecto" (C-17), una sesión en curso sincronizada sería visible a medio hacer.
3. El socio no puede leer el nombre del autor de un comentario (no ve `perfil_cadena` del staff).

## Goals / Non-Goals

**Goals:**
- Lectura del entrenador por RPC `security invoker`: la RLS sigue siendo la única barrera y las RPC solo arman la forma de la respuesta.
- Cerrar los tres huecos con una sola migración y pgTAP primero (TDD).
- Estado de lectura de comentarios invisible para el entrenador.

**Non-Goals:**
- Push o email por comentario nuevo (C-43 se engancha en el insert de `comentario`).
- Que el socio responda comentarios.
- Medidas corporales y fotos de progreso para el entrenador (PA-03).
- Pantalla de historial de entrenamientos en la app: la pantalla de comentarios muestra título y fecha del entrenamiento, sin abrir su detalle.
- Avisos del entrenador a sus socios (PA-14, C-43).

## Decisions

### D1. Lecturas del panel por RPC `security invoker` sobre la RLS
`ficha_socio_entrenador(p_gimnasio, p_socio)` (nombre, sedes en común, último entrenamiento visible, 12 semanas de conteo y volumen), `entrenamientos_visibles_de_socio(p_gimnasio, p_socio, p_antes_de)` (keyset por `(inicio, id)`, de a 20) y `series_visibles_de_ejercicio(p_gimnasio, p_socio, p_ejercicio)`. Son `security invoker`: si la RLS no devuelve filas, la RPC tampoco, sin un `if` propio que pueda desalinearse. Ninguna devuelve `foto_path`. El nombre del socio sale de `socios_visibles_entrenador`, que ya es `security definer` y ya filtra por `es_entrenador_de`.

**Nombres reales tras apply (2026-12-11):** la ficha quedó en `resumen_socio_entrenador(p_gimnasio, p_socio, p_desde)` (total visible, último y entrenamientos recientes; las 12 semanas se agrupan en `packages/shared`), el listado en `entrenamientos_visibles_de_socio(p_gimnasio, p_socio, p_antes_inicio, p_antes_id, p_limite)`, el selector de Progreso en `ejercicios_visibles_de_socio(p_gimnasio, p_socio)` y las series en `series_visibles_de_ejercicio(...)`. `socios_visibles_entrenador` suma sedes, último entrenamiento y conteo de 4 semanas. Los comentarios de un entrenamiento se leen con `comentarios_de_entrenamiento(p_entrenamiento)` (`security definer`, con el nombre del autor desde `perfil_cadena`). El detalle del entrenamiento se lee con `select` directo bajo RLS (sin `foto_path`).
*Alternativa*: `security definer` con chequeo explícito. Se descarta: duplica la regla de acceso y es justo donde un error filtra datos de salud.

### D2. Detalle del entrenamiento por consulta directa con RLS
El detalle lee `entrenamiento`, `ejercicio_de_entrenamiento`, `serie_registrada`, `ejercicio` y `comentario` con el cliente SSR del panel (rol `authenticated`), con columnas explícitas sin `foto_path`. Mismo patrón que la app del socio.

### D3. Progreso calculado en el servidor del panel con `@app/shared`
El 1RM (Epley), el mejor peso y el volumen se calculan con `packages/shared` sobre las series crudas de entrenamientos visibles (regla dura 6). No se lee `record_personal`: un récord logrado en un entrenamiento no visible quedaría expuesto. ~~Los gráficos usan Recharts.~~ **Desvío en apply (2026-12-11):** el panel no tenía Recharts y los tres gráficos (barras por semana y línea de progreso) son SVG simples renderizados en el servidor (`apps/web/src/componentes/panel/Graficos.tsx`), con los tokens del design system; se evita sumar una dependencia y JavaScript en el cliente.
*Alternativa*: una tabla de récords "visibles" en la base. Se descarta: otra copia de una fórmula y otra fuente de verdad.

### D4. Ajustes de RLS
- `privado.puede_ver_entrenamiento_fila`: la rama del entrenador exige además `fin is not null` y `p_usuario <> auth.uid()`.
- `privado.puede_comentar`: exige `e.fin is not null` y `e.usuario_id <> auth.uid()`.
- `privado.entrenador_ve_ejercicio`: mismas condiciones, para no filtrar el nombre de un ejercicio personal usado en una sesión en curso.
Se reemplazan con `create or replace` en la migración nueva; las políticas no cambian de nombre.

### D5. Estado de lectura en una tabla aparte
`comentario_lectura (comentario_id pk → comentario on delete cascade, usuario_id, leido_en)`. RLS: el socio lee las suyas; nadie escribe directo. `marcar_comentarios_leidos(p_ids uuid[])` (`security definer`) inserta solo para comentarios de entrenamientos de `auth.uid()` y no borrados. Un trigger `after update of texto` en `comentario` borra la lectura, así el editado vuelve a no leído.
*Alternativa*: columna `comentario.leido_en`. Se descarta: el entrenador tiene `select` sobre `comentario` y vería si el socio leyó, contra la spec. Separarla evita grants por columna frágiles.

### D6. Comentarios para el socio con nombre del autor
`mis_comentarios(p_gimnasio, p_antes_de)` (`security definer`, filtra `e.usuario_id = auth.uid()` y `e.borrado_en is null`) devuelve texto, fechas, editado, leído, título e inicio del entrenamiento y nombre y apellido del autor desde `perfil_cadena` de esa cadena, nunca el email. `comentarios_no_leidos(p_gimnasio)` devuelve la cantidad y el comienzo del último. El nombre se lee aunque el autor esté de baja.

### D7. Escritura de comentarios desde el panel
Server actions con Zod (`packages/shared`: texto recortado, 1 a 1000) que hacen insert, update o delete directo; la RLS y el trigger de cadena activa deciden. Los errores se traducen a códigos (`SIN_PERMISO`, `CADENA_SUSPENDIDA`, `TEXTO_INVALIDO`) y a textos `es-AR`. Un `insert` rechazado por RLS se reporta como `SIN_PERMISO`.

### D8. App: React Query con caché persistida
La tarjeta de Inicio consulta `comentarios_no_leidos` al enfocar. La pantalla usa `mis_comentarios` y, al cargarse con conexión, llama a `marcar_comentarios_leidos` con los ids mostrados e invalida el conteo. La caché persistida de React Query cubre el caso sin conexión; sin red no se marca nada. **En apply:** la app no persiste la caché de React Query, así que la primera página se guarda en AsyncStorage por persona y cadena (`apps/mobile/src/lib/comentarios.ts`) y se muestra sin conexión con el aviso; la marca "Nuevo" queda fija mientras la pantalla está abierta.

### D9. Rutas del panel
`/panel/[cadena]/socios/[socio]` (ficha con pestañas Actividad y Progreso) y `/panel/[cadena]/socios/[socio]/entrenamientos/[id]`. La guarda de sección permite Socios al entrenador (ya existe); la ficha además exige el rol `entrenador` en la cadena: un admin sin ese rol recibe el mismo "no comparte" que un socio ajeno, sin revelar si existe (D1 devuelve vacío).

## Risks / Trade-offs

- [Costo de `es_entrenador_de` por fila en listas largas] → las RPC filtran primero por `usuario_id = p_socio` y `gimnasio_id` (índice `(usuario_id, inicio desc)`) y la función es `stable`; se mide con `explain analyze` en el seed con 500 entrenamientos.
- [`foto_path` sigue legible en la fila para el entrenador] → no da acceso al archivo (storage lo niega) y las RPC no lo devuelven. Revocar la columna rompería los `select *` del socio; se deja anotado.
- [Comentario escrito justo cuando el socio oculta el entrenamiento] → la RLS lo rechaza en la misma transacción; el panel muestra el error y no reintenta.
- [Sin push, el socio puede no enterarse] → tarjeta en Inicio y entrada en Perfil; C-43 suma el push.
- [Volver a dar el consentimiento reabre entrenamientos viejos visibles] → es lo que pide la spec (el socio eligió cada uno); el texto del consentimiento ya lo dice.

## Decisiones aprobadas

Aprobadas por el usuario el 2026-12-11, junto con la propuesta (governance CRÍTICO):

1. Aviso al socio dentro de la app (tarjeta en Inicio, pantalla de comentarios, entrada en Perfil con no leídos); el push queda para C-43.
2. El entrenador puede borrar sus propios comentarios; se corrige la RBAC de la KB a CRUD propios.
3. Progreso y récords del entrenador calculados solo con entrenamientos visibles, sin leer `record_personal`.
4. El entrenador ve ejercicios, series, RPE y notas; nunca la foto del entrenamiento, medidas ni nutrición (PA-03).
5. Los comentarios siguen siendo del socio después del corte, con el nombre del autor y sin su email; borrar el entrenamiento los oculta.
6. Volver a dar el consentimiento devuelve el acceso a los entrenamientos que siguen visibles.
7. Estado de lectura en `comentario_lectura`, invisible para el entrenador; editar vuelve a no leído.

## Migration Plan

1. Migración `2026122812xxxx_entrenador_vista_comentarios.sql`: `create or replace` de las tres funciones privadas, tabla `comentario_lectura` con RLS forzada, trigger de edición, y las RPC de D1 y D6 con `revoke`/`grant` explícitos.
2. Tests pgTAP nuevos y casos en `440_matriz_acceso` y `455_seguridad_funciones`, en rojo antes de la migración.
3. Rollback: una migración inversa que restaura las funciones de C-14 y borra la tabla y las RPC nuevas; no hay datos que migrar.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-11)
- Mockups: `openspec/changes/c-40-entrenador-vista-comentarios/mockups/` (`panel.html`, `app.html`, `README.md`)
- Approval: approved (2026-12-11, by user)
- Preview: rendered (2026-12-11, `mockups/previews/`, 1440×900 y 390×844)
- Visual verify: panel passed (2026-12-11, `mockups/verify/panel-*-{desktop,mobile}.png`: Socios, Ficha Actividad y Progreso, Detalle con comentarios, "no te comparte"; se corrigieron la tabla de entrenamientos y las series en móvil para que sigan como tabla, como en los mockups 2 y 4). Diferencias menores: sin flecha al final de cada fila de entrenamientos. App: manual (2026-12-11) — cubierta por Jest + RNTL (`src/pruebas/comentarios.test.tsx`), sin captura en simulador; checklist: tarjeta de Inicio solo con no leídos, pantalla con Nuevos/Anteriores y "· editado", vacío con "Ir a Privacidad", sin conexión con el aviso, error con "Reintentar", fila de Perfil con el contador.
