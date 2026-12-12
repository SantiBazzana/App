# Design

## Context

Motivación en `proposal.md` (Why). Lo que ya existe y condiciona el diseño:

- `sync_entrenamiento` (C-14, `20261209120000_entrenamientos.sql`) es la única puerta de escritura de entrenamientos. Al final recalcula volumen y récords sobre todo el historial, y es idempotente. Nada más dispara cambios de progreso: ni borrar ni corregir un entrenamiento pasa por otro lado.
- `privado.volumen_serie` ya calcula el volumen en SQL, con paridad probada contra `packages/shared` (excepción aprobada a la regla dura 6).
- La racha (RN-PR-03) existe solo en `packages/shared/src/entrenamiento/racha.ts`, con la zona del teléfono. Es la racha **actual**; acá hace falta la **mejor** dentro de un período.
- `gimnasio.zona_horaria` es obligatoria.
- `secciones.ts` ya tiene `desafios` para Jefe y admin de sede, con `disponible: false`.
- `400_datos_del_titular.test.sql` falla si aparece una tabla con `usuario_id` sin exportación ni borrado.
- Todavía no hay push (C-43).

## Goals / Non-Goals

**Goals:**
- El servidor es la única fuente del progreso, el ranking y los logros.
- Que sea imposible, no solo invisible, unir un alias con una persona desde el panel o desde otra cuenta.
- Que desafíos y logros nunca rompan la sincronización de un entrenamiento.

**Non-Goals:**
- Desafíos por sede (se podría sumar después con un `sede_id` opcional), por equipos o de toda la plataforma.
- Detectar entrenamientos inventados: el socio carga sus datos. El tope de uno por día limita el abuso más simple.
- Premios o identificación del ganador dentro del sistema: el ganador se presenta con su teléfono.
- Datos en vivo: el ranking se refresca al abrir o al deslizar.

## Decisions

### D1. Modelo
- `desafio`: `id`, `gimnasio_id`, `titulo` (3–60), `descripcion` (hasta 300), `tipo`, `ejercicio_id` (obligatorio solo en `volumen_ejercicio`), `objetivo numeric`, `inicio date`, `fin date`, `ranking_visible`, `creado_en`, `actualizado_en`, `borrado_en`. Checks de duración (7 a 31 días) y de coherencia tipo–ejercicio; el ejercicio se valida por trigger (tipo `peso_reps`, general o de la cadena, no borrado).
- `participacion_desafio`: `id`, `desafio_id`, `usuario_id`, `gimnasio_id`, `progreso numeric`, `alias_publico` (nulo sin ranking), `alias_oculto`, `creado_en`. Único `(desafio_id, usuario_id)` y único `(desafio_id, privado.normalizar(alias_publico))`.
- `logro` (catálogo): `clave` (pk), `metrica` (`entrenamientos | records | racha | desafios`), `umbral`, `orden`. Se carga en la migración, no en el seed, porque producción lo necesita. Los textos salen de i18n por clave.
- `logro_usuario`: `(usuario_id, gimnasio_id, logro)` pk, `entrenamiento_id` (`on delete set null`), `obtenido_en`, `visto_en`. Suma `gimnasio_id` a lo que dice la KB, por DD-13 (datos por cadena).

Las fechas son `date` y se interpretan en la zona de la cadena: todos los participantes compiten con el mismo calendario. El estado (próximo, en curso, cerrando, terminado) se deriva, no se guarda.

Solo se admiten ejercicios `peso_reps` en kilos: en los de peso corporal el volumen incluye el peso de la persona, y el ranking lo dejaría deducir.

### D2. Progreso guardado y recalculado desde cero
`privado.actualizar_desafios(usuario, gimnasio)` recalcula `progreso` en las participaciones no cerradas (`hoy <= fin + 3`) de esa persona. Se llama al sincronizar y al sumarse. Recalcular desde cero, y no sumar de a poco, hace que reintentos, correcciones y borrados den siempre el resultado correcto, como los récords.
*Alternativa*: calcular el ranking al leerlo. Se descarta: recorre las series de todos los participantes en cada apertura y no permite dejar fijo el resultado final.

### D3. Mejor racha en SQL (excepción a la regla dura 6, aprobada)
`privado.mejor_racha(usuario, gimnasio, desde, hasta)` agrupa por `date_trunc('week', …)` en la zona de la cadena y toma el tramo más largo. La usan el desafío de semanas y los logros de racha. No duplica `rachaSemanal`: calcula otra cosa (mejor contra actual) y vive en un solo lugar, porque el teléfono no la necesita. Se prueba con pgTAP, con casos de cruce de año y de domingo a la noche.
*Alternativa*: función en `packages/shared` más paridad generada, como en C-14. Se descarta: sería código sin uso fuera del test.

### D4. Logros por métrica y umbral
`privado.otorgar_logros(usuario, gimnasio, entrenamiento)` calcula las 4 métricas en una consulta e inserta los logros cuyo umbral se alcanza, con `on conflict do nothing`. Agregar un logro de una métrica existente es una fila y dos textos. La métrica `records` cuenta los `record_personal` cuyo ejercicio tiene, además, un entrenamiento anterior con series que cuentan: así la primera vez en un ejercicio no otorga nada.

### D5. Enganche en la sincronización
`sync_entrenamiento` llama a `actualizar_desafios` y después a `otorgar_logros`, al final, dentro de un bloque con `exception when others` que deja un `warning`. Un error ahí no revierte el entrenamiento, y la próxima sincronización recalcula todo. `privado.estado_entrenamiento` suma `logrosNuevos` (los logros con ese `entrenamiento_id`), con el mismo criterio que `recordsNuevos`: un reintento devuelve lo mismo. Es un campo agregado; una app vieja lo ignora.
*Alternativa*: un trigger sobre `entrenamiento`. Se descarta: correría antes del recálculo de récords y varias veces por sincronización.

### D6. Lectura y escritura solo por RPC
- RLS forzada en las 4 tablas. `desafio`: la leen los miembros activos de la cadena y el superadmin, si no está borrado. `participacion_desafio` y `logro_usuario`: solo el titular. `logro`: cualquiera con sesión. Sin grants de escritura directa.
- App (`security definer`, exigen socio activo): `desafios_de_la_app(p_gimnasio)`, `participar_en_desafio(p_desafio, p_alias)` (también cambia el alias), `dejar_desafio(p_desafio)`, `ranking_desafio(p_desafio)` (50 primeros más la fila propia, con `es_propia`), `mis_logros(p_gimnasio)` (catálogo, avance y fecha) y `marcar_logros_vistos(p_gimnasio, p_claves)`.
- Panel (`security definer`, exigen `jefe_admin` o `admin_sede`): `desafios_del_panel(p_gimnasio)`, `guardar_desafio(p_gimnasio, p_desafio)`, `borrar_desafio(p_desafio)`, `ranking_desafio_panel(p_desafio, p_desde, p_limite)` y `ocultar_alias(p_participacion)`.
- El ranking del panel incluye el `id` de la participación para poder ocultar el alias. Es un UUID al azar que no figura en ninguna otra lectura, así que no identifica a nadie. El ranking de la app no lo incluye.

Las lecturas de conjunto son `security definer` porque la RLS deja ver solo la fila propia; cada una devuelve columnas explícitas, sin `usuario_id`. `455_seguridad_funciones` las revisa.

### D7. Errores
`SIN_PERMISO`, `CADENA_SUSPENDIDA`, `DATOS_INVALIDOS`, `DESAFIO_INEXISTENTE` (también para el de otra cadena, sin revelar que existe), `DESAFIO_TERMINADO`, `DESAFIO_BLOQUEADO` (campo fijo), `ALIAS_INVALIDO` y `ALIAS_EN_USO`. El panel y la app los traducen a textos es-AR.

### D8. Panel
Rutas `desafios`, `desafios/nuevo`, `desafios/[id]` y `desafios/[id]/editar`, con el patrón de C-39: servicio de servidor, acciones con Zod y guarda de sección. Sin JavaScript de cliente salvo el formulario y los diálogos. "Cerrando" figura en el grupo En curso.

### D9. App
Rutas `/desafios`, `/desafios/[id]` y `/logros`. React Query más la última respuesta en AsyncStorage por persona y cadena, como en C-40. El alias se pide en una hoja. El resumen toma `logrosNuevos` de la respuesta de la sincronización, los celebra junto a los récords y los marca vistos. Una sincronización que aplica cambios invalida desafíos y logros.

## Risks / Trade-offs

- [La racha de un desafío o un logro puede diferir de la de Progreso, que usa la zona del teléfono y cuenta entrenamientos sin series] → solo pasa en el borde de la semana o con entrenamientos vacíos; los textos del desafío dicen qué cuenta.
- [Costo extra en cada sincronización] → todo filtra por `(usuario_id, gimnasio_id)`, que tiene índice; se mide con 500 entrenamientos y 3 desafíos, con un tope de 50 ms agregados.
- [Un error silencioso en D5 deja progresos viejos] → el `warning` queda en los logs de Postgres y la próxima sincronización lo corrige.
- [Con pocos participantes, un alias se puede adivinar] → participar es voluntario y la app lo avisa antes; no se muestra un mínimo artificial.
- [Alias ofensivos] → ocultar desde el panel (también lo piden las tiendas para contenido de usuarios).
- [Los logros del historial quedan con la fecha de la migración] → se acepta; no hay usuarios reales todavía.

## Migration Plan

1. Migración `20261229120000_desafios_logros.sql`: tipos, tablas con RLS, catálogo, funciones, `create or replace` de `sync_entrenamiento`, `estado_entrenamiento`, `exportar_datos_titular` y `borrar_datos_titular`, RPC con `revoke`/`grant` explícitos y otorgamiento inicial de logros a los socios con historial.
2. Después, panel y app. La app vieja sigue funcionando.
3. Rollback: migración inversa que restaura las cuatro funciones y borra las tablas. Se pierden participaciones y logros; los entrenamientos no se tocan.

## Decisiones aprobadas

Aprobadas por el usuario el 2026-12-12, junto con la propuesta y los mockups:

1. Días entrenados: cuenta como máximo un entrenamiento por día.
2. Entrenamientos que se sincronizan tarde: suman hasta 3 días después del final.
3. El ranking lo ven solo los participantes y los admins.
4. Los desafíos son de toda la cadena; los gestionan el Jefe y cualquier admin de sede, también los creados por otro.
5. El entrenador no tiene la sección Desafíos en el panel (como aprobó C-35), aunque la RBAC de la KB le da lectura. La base sí le deja leer el desafío, y la KB se aclara.
6. El gimnasio nunca sabe quién está detrás de un alias; el ganador se presenta con su teléfono.
7. El admin puede ocultar un alias ofensivo.
8. Catálogo inicial de 10 logros.
9. Excepción a la regla dura 6 para la mejor racha en SQL (D3).

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-12)
- Mockups: `openspec/changes/c-41-desafios-ranking-logros/mockups/` (`panel.html`, `app.html`, `README.md`)
- Approval: approved (2026-12-12, by user)
- Preview: rendered (2026-12-12, `mockups/previews/`, 1440×900 y 390×844)
- Visual verify: differences (2026-12-12). Capturas en `mockups/verify/` a 390×844 y 1440×900, tema oscuro; sin errores de consola ni respuestas fallidas en panel y app. Diferencias menores: el ranking del panel muestra el encabezado "Acciones" de la tabla común; los selectores de fecha usan el formato del navegador. Sin captura (cubiertas por tests): app 5 (alias en uso), 7 (puesto mayor que 50) y 13 (sin conexión y alias oculto); no se revisó el tema claro.
