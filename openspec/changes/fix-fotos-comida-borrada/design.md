## Context

Ver `proposal.md`. Gobernanza: CRÍTICA (dato de alimentación, borrado permanente). No se escribe la migración sin aprobación.

`privado.borrar_comida_vacia` marca `registro_comida.borrado_en`; el socio también puede marcarlo directo (grant de `update (borrado_en)`). La app no ofrece restaurar una comida: el «Deshacer» del diario demora el borrado 5 segundos antes de mandarlo a la base.

`## UI Mockups`: Decision: no (no UI).

## Goals / Non-Goals

**Goals:** que la foto de una comida borrada, su archivo y sus análisis se eliminen; que también salgan las ya afectadas.

**Non-Goals:** borrado instantáneo al borrar la comida; purgar las filas de comidas borradas; cambiar la app, la cuota o el gasto.

## Decisions

**D1. La condición de huérfana se calcula al listar.** `fotos_comida_huerfanas` devuelve las fotos sin comida y también las vinculadas a una comida con `borrado_en`. La Edge Function ya borra el archivo, después la fila, y los análisis caen en cascada. Alternativas:

- Un trigger sobre `borrado_en` que ponga `registro_id = null`: pierde el vínculo, la foto podría reaparecer en «fotos por revisar» (habría que marcarla además como descartada) y las ya afectadas necesitan un `update` aparte.
- Un trigger que borre la fila de `foto_comida`: el archivo queda en Storage sin nada que lo liste. Descartada.
- Borrar en el momento (la app, o `pg_net` hacia una Edge Function): la app no cubre los borrados hechos por API ni los viejos, y lo otro agrega infraestructura para ganar menos de un día.

**D2. 24 horas desde el borrado.** El plazo se cuenta desde `borrado_en`; para las fotos sin comida sigue contando desde `creado_en`. Alternativa: borrarlas en la primera corrida siguiente, sin plazo; se elimina antes, pero un borrado hecho un minuto antes de la corrida no deja margen.

```sql
select f.id, f.storage_path
  from public.foto_comida f
  left join public.registro_comida r on r.id = f.registro_id
 where (f.registro_id is null or r.borrado_en is not null)
   and coalesce(r.borrado_en, f.creado_en) < now() - p_gracia
 order by coalesce(r.borrado_en, f.creado_en)
 limit p_limite;
```

**D3. Fotos ya afectadas:** no hace falta migrar datos. Con la función nueva quedan listadas las que tengan la comida borrada hace más de 24 horas, y la corrida diaria las borra (hasta 5.000 por corrida; el resto, al día siguiente). El borrado es permanente. En la base local hay 0; en entornos remotos no se contó. Consulta de conteo:

```sql
select count(*) from public.foto_comida f
  join public.registro_comida r on r.id = f.registro_id
 where r.borrado_en is not null;
```

**D4. Cuota y gasto:** `privado.consumo_ia` y `privado.gasto_ia` no tienen trigger de `delete`; no se toca nada y el test lo cubre.

## Risks / Trade-offs

- [Alguien restaura una comida por API (`borrado_en = null`) pasadas 24 horas y la foto ya no está] → la app no ofrece restaurar.
- [Se mueven todos los ítems a otra comida: la original queda borrada y su foto se elimina aunque los ítems sigan] → la app no mueve ítems; hoy esa foto igual queda invisible.
- [Borrar el último ítem y volver a cargar el momento crea una comida sin la foto] → ya es así; ahora además se borra.
- [La función dice «huérfanas» y abarca un caso más] → se actualiza su comentario; renombrarla obliga a tocar la Edge Function y los tipos sin ganancia.

## Migration Plan

`20270108120000_fotos_comida_borrada.sql`: un `create or replace function`. No requiere desplegar la Edge Function ni orden con ella. Rollback: restaurar la definición de `20270103120000` (lo ya borrado no se recupera).
