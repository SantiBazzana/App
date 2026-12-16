# Design

## Context

- Parte 1 (`c-55-nutricionista-de-cadena-dietas`, PR 115): rol `nutricionista`, `vinculo_nutricionista`, `privado.nutricionista_de` como única puerta (D4), `dieta` y `dieta_item` con valores congelados, `ficha_socio_nutricion` sin fotos, peso ni medidas.
- C-33 ya resolvió lo mismo para el profesional externo: `acceso_profesional.secciones`, `deficit_habilitado_en`, `privado.deficit_habilitado` y el trigger que rechaza «bajar grasa» en menores. Se reusa el patrón y las fuentes de datos (peso de entrenamientos, `medida_corporal`, `foto_progreso`, fotos de platos firmadas).
- El diario ya tiene `agregar_a_comida` y `copiar_comida` (origen `copia`, valores recalculados). Escribe en línea, no por el outbox.
- Governance **CRÍTICO** (datos de salud de un tercero, menores): nada de código hasta que el usuario apruebe P1–P4, D1–D9 y los mockups.

## Goals / Non-Goals

**Goals:** cargar una comida de la dieta con un toque; que el socio comparta fotos, peso y medidas una por una; que el nutricionista habilite «bajar grasa» a un menor.
**Non-Goals:** puntaje de cumplimiento, carga sin conexión, entrenamientos para el nutricionista, avisos al tutor, elegir fecha al cargar.

## Preguntas de producto (aprobadas por el usuario el 2026-12-16, opción recomendada en las cuatro; D1–D9 aprobadas)

- **P1 ¿Dónde y cuándo carga el toque?** Recomendado: siempre en **hoy**, en el momento de esa comida, tal cual está en la dieta; se ajusta después en el diario. Desde otro día de la semana el botón dice «Cargar hoy». Alternativa: abrir una hoja para elegir fecha y ajustar gramos antes; más control, pero deja de ser «un toque».
- **P2 ¿Qué pasa con los ítems libres («Ensalada, a gusto»)?** Recomendado: no se cargan y la app avisa cuáles quedaron afuera. Alternativa: cargarlos como carga rápida con 0 kcal, que ensucia el diario con valores falsos.
- **P3 ¿Cómo se elige qué se comparte?** Recomendado: cuatro interruptores (fotos de platos, peso, medidas, fotos de progreso), **todos apagados** al elegir; la app los ofrece justo después de elegir y se cambian en «Mi nutricionista». Fotos de progreso no aparece para menores (C-34). Alternativa: un solo «compartir todo».
- **P4 ¿Cómo habilita el déficit a un menor?** Recomendado: desde la ficha, con una declaración «Evalué a [nombre] y el déficit es adecuado para su caso»; se registra quién y cuándo, dura lo que el vínculo y el socio recibe un aviso sin contenido. Si se pierde con un objetivo «bajar grasa» ya guardado, la app le avisa al socio que tiene que cambiarlo, como en C-33. Alternativa: avisar también al tutor por mail; queda fuera porque C-33 no lo hace y sumaría un mail nuevo.

## Decisions

- **D1 Origen `dieta`.** Valor nuevo en `origen_item_comida`, en una migración propia (el valor no se puede usar en la transacción que lo crea). El ítem guarda `dieta_item_id` (nullable, `on delete set null`) y `gramos_dieta`, para la marca «con cambios» y para detectar la carga repetida. No se reusa `copia`: esa recalcula con el catálogo actual y acá valen los valores de la dieta.
- **D2 `cargar_comida_de_dieta(p_gimnasio, p_dia, p_momento)`.** `security invoker` para que rijan las políticas de escritura del diario; lee la dieta publicada del propio socio (la RLS de la parte 1 ya se la deja leer), copia los ítems con alimento y sus valores congelados, ignora los libres y devuelve `{carga_id, cargados, salteados[]}`. La fecha es `privado.dia_cadena`, nunca la del teléfono. Si ya hay ítems de esa misma comida hoy y no viene `p_repetir = true`, devuelve `YA_CARGADA` sin escribir.
- **D3 Deshacer.** Cada carga tiene un `carga_id` (uuid en el ítem). `deshacer_carga_de_dieta(p_carga)` borra solo los ítems de esa carga del propio socio y del día de hoy. Si el socio ya editó alguno, se borra igual: deshacer es «volver a como estaba».
- **D4 Secciones en el vínculo.** `vinculo_nutricionista.secciones text[] not null default '{}'` con check `<@ array['fotos','peso','medidas','fotos_progreso']` y `secciones_cambiadas_en`. Se reusa `privado.validar_secciones_profesional` sin «comidas» (siempre va) y sin «entrenamientos» (fuera de alcance). Elegir o cambiar de nutricionista crea un vínculo nuevo con `'{}'`.
- **D5 Una sola RPC para el socio.** `compartir_con_nutricionista(p_gimnasio, p_secciones text[])` valida edad, `medidas_corporales` y la versión vigente de `compartir_nutricionista` (`CONSENTIMIENTO_DESACTUALIZADO` si es la anterior).
- **D6 Ficha.** `ficha_socio_nutricion` suma `secciones`, `peso`, `medidas`, `fotosProgreso` y `ruta` de la foto del plato solo para lo prendido, con la misma puerta D4 de la parte 1. Las consultas se mueven a funciones `privado.*` compartidas con `diario_profesional` de C-33 para no duplicarlas. Peso: medición del día y, si no hay, el último entrenamiento del día.
- **D7 Déficit.** `vinculo_nutricionista.deficit_habilitado_en`, `deficit_habilitado_por`. `privado.deficit_habilitado` pasa a ser «acceso de C-33 válido **o** `privado.nutricionista_de` no nulo con `deficit_habilitado_en`». Como `nutricionista_de` ya revisa consentimientos, tutor, sede y membresías, la habilitación se pierde sola cuando el vínculo deja de valer; además se limpia al terminar el vínculo. RPC `habilitar_deficit_menor_nutricionista(p_gimnasio, p_socio, p_habilitado)`.
- **D8 Avisos.** Tipo nuevo `deficit_nutricionista` en `notificacion` («Tu nutricionista cambió tus objetivos»), sin contenido. Cambiar secciones no avisa a nadie.
- **D9 Exportación y borrado.** La exportación del socio suma secciones, fechas de cambio y la habilitación; el borrado de cuenta y la baja de cadena ya borran el vínculo. Los ítems de diario con `dieta_item_id` quedan del socio si se borra la dieta.

## Desvíos al implementar (2026-12-16)

- **D1**: el ítem no referencia `dieta_item`. Guarda `carga_id`, `dieta_dia` y `gramos_dieta`; con eso se marca «con cambios», se detecta la repetición y se deshace, sin depender de una dieta que el nutricionista reemplaza al publicar.
- **D2**: `cargar_comida_de_dieta` es `security definer`, no `invoker`. Con `invoker` el teléfono habría podido insertar ítems `dieta` con valores inventados; ahora el trigger rechaza ese origen sin `carga_id`, que el usuario no puede escribir. Los permisos se verifican dentro de la función.
- **D6**: el peso del nutricionista usa `privado.peso_de` (la medición gana al entrenamiento). El del profesional de C-33 no cambia. El rango es el que elige la ficha (7, 30 o 90 días).
- La versión vigente de `compartir_nutricionista` pasa a `2026-12-provisorio-2`: para prender una sección con la anterior, la app muestra el texto nuevo y pide aceptarlo.

## Risks / Trade-offs

- [Cargar duplica comidas por dos toques] → `YA_CARGADA` y bloqueo del botón mientras carga.
- [Valores de la dieta distintos del catálogo actual] → esperado: el socio come lo que le indicaron; la base usa los de la dieta.
- [El nutricionista guarda fotos fuera de la app] → inevitable; el aviso al prender cada sección lo dice.
- [Consejo de salud a menores] → declaración explícita, registro de quién y cuándo, y revisión legal en C-49.
- [Dos funciones de ficha que se desalinean] → consultas compartidas en `privado` (D6) con tests de las dos.

## Migration Plan

Dos migraciones aditivas: enums (`origen_item_comida.dieta`, `tipo_notificacion.deficit_nutricionista`) y el resto. Vínculos existentes quedan con `secciones = '{}'`. Vuelta atrás: quitar columnas y RPC y restaurar funciones; los valores de enum quedan sin uso.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-16)
- Mockups: `mockups/`
- Approval: approved (2026-12-16, by user)
- Preview: rendered (2026-12-16, `mockups/previews/`, Playwright 390×844 y 1440×900)
- Visual verify: passed (2026-12-16, `mockups/verify/`; panel contra el servidor de desarrollo y app contra su web exportada, datos ficticios). Diferencias menores: la hoja de carga repetida dice «No, volver» (hoja compartida de la app) y el peso sigue el período elegido en la ficha. Sin capturar: tema claro, ficha sin nada opcional en un mayor, menor ya habilitado, aviso y objetivos del menor (cubiertos por tests).
