## 1. Base

- [x] 1.1 Reescribir `supabase/tests/599_costo_ia.test.sql` sobre el gasto conservado (titular, limpieza, cuenta, reintentos, sin doble conteo, sin acceso para `authenticated` y `anon`) y verlo fallar
- [x] 1.2 Migración `20270107120000_gasto_ia.sql` (D1, D2, D5, D6); aplicarla con `supabase migration up --local`; 599 en verde
- [x] 1.3 Test y función `anotar_gasto_ia` (D4), solo `service_role`

## 2. Edge

- [x] 2.1 Test y cambio en `procesar.ts` para D4; `pnpm test:funciones` en verde

## 3. Cierre

- [x] 3.1 Actualizar `database.types.ts` y `knowledge-base/04_modelo_de_datos.md`; `pnpm typecheck` en verde
- [x] 3.2 `pnpm test:db` en verde
