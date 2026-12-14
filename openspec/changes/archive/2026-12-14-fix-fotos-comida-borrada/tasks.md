## 1. Base

- [x] 1.1 Escribir `supabase/tests/606_fotos_comida_borrada.test.sql` y verlo fallar (casos 2, 3 y 6)
- [x] 1.2 Aprobación del usuario sobre D1–D3
- [x] 1.3 Migración `20270108120000_fotos_comida_borrada.sql`; aplicarla con `supabase migration up`; 606 en verde
- [x] 1.4 Sumar a 606 el caso de una comida vigente con un ítem borrado de varios

## 2. Edge

- [x] 2.1 Test en `supabase/functions/_tests/fotos-comida.test.ts`: la limpieza borra el archivo y la fila de la foto de una comida borrada y deja la vigente; actualizar el comentario de `limpiar-media-huerfana`

## 3. Cierre

- [x] 3.1 Actualizar `knowledge-base/08_arquitectura_propuesta.md`
- [x] 3.2 `pnpm test:db` (sobre una base limpia y aislada) y `pnpm test:funciones` en verde
