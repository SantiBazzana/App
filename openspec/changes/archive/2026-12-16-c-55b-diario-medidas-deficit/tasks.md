# Tasks

## 0. Aprobaciones

- [x] 0.1 P1–P4 y D1–D9 aprobadas por el usuario (verificar: registrado en `design.md`)
- [x] 0.2 Mockups de `mockups/` aprobados (verificar: `Approval: approved` en `design.md`)
- [x] 0.3 `c-55-nutricionista-de-cadena-dietas` archivado antes de archivar este change

## 1. Base (test pgTAP primero)

- [x] 1.1 Migración de enums: `origen_item_comida.dieta` y `tipo_notificacion.deficit_nutricionista` (`pnpm test:db`)
- [x] 1.2 Tests y `cargar_comida_de_dieta`: valores de la dieta, libres salteados, fecha de la cadena, `YA_CARGADA`, consentimientos, tutor, dieta sin seguimiento, otra cadena (`pnpm test:db`)
- [x] 1.3 Tests y `deshacer_carga_de_dieta`: solo esa carga, solo del titular y de hoy (`pnpm test:db`)
- [x] 1.4 Tests y secciones del vínculo: `compartir_con_nutricionista`, menor sin fotos de progreso, `medidas_corporales`, versión del consentimiento, vínculo nuevo sin secciones (`pnpm test:db`)
- [x] 1.5 Tests y ficha: cada sección prendida y apagada, peso mezclado, fotos firmadas, marca de origen, nadie del gimnasio lee; consultas compartidas con C-33 sin romper sus tests (`pnpm test:db`)
- [x] 1.6 Tests y déficit: habilitar, quitar, `NO_ES_MENOR`, pérdida al terminar o invalidarse el vínculo, trigger de metas con las dos fuentes, aviso (`pnpm test:db`)
- [x] 1.7 Tests y exportación, borrado de cuenta y baja de cadena (`pnpm test:db`)

## 2. Shared

- [x] 2.1 Tests, esquemas Zod de secciones y de la respuesta de carga, texto legal nuevo y tipos regenerados (`pnpm --filter @app/shared test`)

## 3. Web

- [x] 3.1 Ficha: fotos de platos, peso con gráfico, medidas, fotos de progreso, «No te comparte…» y marca «De la dieta» (`pnpm test`)
- [x] 3.2 Tarjeta y diálogo de «bajar grasa» para menores (`pnpm test`)
- [x] 3.3 e2e Playwright: el socio prende peso, la nutricionista lo ve; lo apaga y deja de verlo; habilitar déficit a un menor (`pnpm --filter @app/e2e test:e2e:panel`)

## 4. Móvil

- [x] 4.1 Tests y «Cargar al diario» en Mi dieta y en la tarjeta de hoy, con deshacer, carga repetida, libres salteados y sin conexión (`pnpm test`)
- [x] 4.2 Tests y marca «De la dieta» en el diario (`pnpm test`)
- [x] 4.3 Tests y «Qué le compartís»: después de elegir y en Mi nutricionista, con medidas sin consentimiento y menor (`pnpm test`)
- [x] 4.4 Tests y avisos de «bajar grasa» en Objetivos y en la bandeja (`pnpm test`)

## 5. Cierre

- [x] 5.1 Suite completa, lint y typecheck; comparar con los mockups en 390×844 y 1440×900
- [x] 5.2 Actualizar KB (RN-NU-08, RN-CO-06, modelo de datos, flujos) y `CHANGES.md`
- [x] 5.3 Prueba en teléfono con el usuario
