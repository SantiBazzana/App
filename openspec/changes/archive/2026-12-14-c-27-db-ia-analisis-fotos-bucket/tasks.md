# Tasks

> Governance CRÍTICO: aprobado por el usuario el 2026-12-14 (todas las decisiones recomendadas). TDD: cada grupo empieza por sus tests en rojo, contra Supabase local real.

## 1. Tests de base (rojo)

- [x] 1.1 `supabase/tests/590_fotos_comida_datos.test.sql`: tablas, enum, checks, ruta deducida de la fila, `usuario_id`/`gimnasio_id`/`storage_path` inmutables, vínculo a comida propia, de la misma cadena y no borrada, una foto por comida, cascada a `analisis_ia`.
- [x] 1.2 `592_fotos_comida_permisos.test.sql`: titular ve y borra; otro socio, entrenador, admin de sede, Jefe, superadmin y anónimo de la misma cadena y de otra no ven ni cambian nada; retiro de `registro_nutricional` corta la lectura sin borrar; retiro de `fotos_ia` e IA apagada frenan altas pero no la lectura; cadena suspendida no acepta altas; columnas de costo, tokens y modelo no legibles por el socio; el socio no escribe `analisis_ia`.
- [x] 1.3 `594_cuota_ia.test.sql`: `reservar_analisis_ia` con tope 3, `CUOTA_AGOTADA`, día de la cadena (cambio de día en el huso de la cadena), cuota por cadena, errores que no cuentan, idempotencia por foto, códigos `IA_DESHABILITADA`/`SIN_CONSENTIMIENTO`/`FOTO_AJENA`/`CADENA_INACTIVA`; `registrar_resultado_analisis_ia` con transiciones, máximo 3 intentos y acumulación de tokens y costo; `mi_cuota_ia`; solo `service_role` ejecuta las RPC del servidor.
- [x] 1.4 `596_fotos_comida_storage.test.sql`: subir solo con fila propia y condiciones de D5, carpeta ajena, sin update, borrar siempre, lectura con `registro_nutricional`.
- [x] 1.5 Actualizar `440_matriz_acceso` (`foto_comida`, `analisis_ia`), `445_matriz_storage` (`fotos-comida`) y `400_datos_del_titular` (exportación, resumen y borrado con las tablas nuevas).

## 2. Migración (verde)

- [x] 2.1 `supabase/migrations/20270103120000_fotos_comida_ia.sql`: enum `estado_analisis_ia`, tablas `foto_comida` y `analisis_ia` con índices, grants por columna, RLS + `force`, triggers de inmutables y de vínculo.
- [x] 2.2 Helpers `privado.puede_subir_foto_comida`, `privado.analisis_ia_por_socio_dia()`, `privado.dia_cadena`, y las políticas de D5.
- [x] 2.3 RPC `reservar_analisis_ia`, `registrar_resultado_analisis_ia` (solo `service_role`) y `mi_cuota_ia` (authenticated).
- [x] 2.4 Bucket `fotos-comida` (privado, JPEG, 2 MB) y políticas de insert, select y delete sobre `storage.objects`.
- [x] 2.5 `fotos_comida_huerfanas()` (solo `service_role`) y reemplazo de `exportar_datos_titular`, `resumen_borrado_titular` y `borrar_datos_titular`.
- [x] 2.6 `pnpm` de tipos de base regenerados en `packages/shared/src/database.types.ts`; `supabase db reset` y todos los pgTAP en verde.

## 3. `packages/shared`

- [x] 3.1 Test primero: paridad del tope (lee `privado.analisis_ia_por_socio_dia` de la migración y lo compara con `ANALISIS_IA_POR_SOCIO_DIA`).
- [x] 3.2 Constante `URL_FIRMADA_FOTO_COMIDA_SEGUNDOS = 600`, helper `rutaFotoComida(usuario, gimnasio, foto)` y esquema Zod de `mi_cuota_ia`, con tests; exportarlos desde `index.ts`.

## 4. Edge Functions

- [x] 4.1 Tests de integración en `supabase/functions/_tests`: URL firmada vencida, no se puede firmar tras retirar `registro_nutricional`, el borrado de la cuenta borra los archivos de `fotos-comida`, la limpieza borra las fotos huérfanas y deja las vinculadas, la exportación trae `fotosComida` a 10 minutos.
- [x] 4.2 `borrar-mi-cuenta`: borra las rutas `fotosComida` del resumen antes de llamar a `borrar_datos_titular`.
- [x] 4.3 `limpiar-media-huerfana`: borra archivo y fila de las fotos de comida huérfanas.
- [x] 4.4 `exportar-mis-datos`: firma las fotos de comida con `URL_FIRMADA_FOTO_COMIDA_SEGUNDOS`.

## 5. Documentación

- [x] 5.1 KB: RN-IA-08 (tope fijo por cadena con IA encendida, sin plan), `04_modelo_de_datos.md` §foto_comida / §analisis_ia, `08_arquitectura_propuesta.md` §Seguridad (bucket `fotos-comida`, ruta, 10 minutos, huérfanas).
- [x] 5.2 Verificación final: `pnpm test`, `pnpm typecheck`, `pnpm lint`, pgTAP completos y `openspec validate --strict`.
