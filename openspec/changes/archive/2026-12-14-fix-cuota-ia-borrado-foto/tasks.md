## 1. Prueba del problema

- [x] 1.1 `supabase/tests/598_cuota_ia_borrado.test.sql` reproduce el abuso (fallan las aserciones 3, 5 y 7)

## 2. Base (requiere aprobación: governance CRÍTICA)

- [x] 2.1 Sumar al test: `anon` y `authenticated` sin privilegios sobre `privado.consumo_ia`, y borrado de cuenta según D3
- [x] 2.2 Migración `20270106120000_cuota_ia_consumo.sql`: tabla, RLS, trigger, carga inicial y redefinición de `reservar_analisis_ia`, `mi_cuota_ia` y `borrar_datos_titular`

## 3. Verificación

- [x] 3.1 `pnpm test:db` en verde
- [x] 3.2 `pnpm test:funciones` (análisis y limpieza) en verde
