-- =============================================================================
-- fix-fotos-comida-borrada (CRÍTICO, aprobado por el usuario el 2026-12-14)
--   D1  la limpieza también lista las fotos de comidas borradas
--   D2  24 horas desde el borrado; sin comida, 24 horas desde que se creó la foto
--   D3  las ya retenidas salen solas en la primera corrida
-- Antes solo se listaban las fotos sin comida: la de una comida borrada no se eliminaba nunca.
-- Diseño: openspec/changes/fix-fotos-comida-borrada/design.md
-- =============================================================================
create or replace function public.fotos_comida_huerfanas(p_gracia interval default interval '24 hours',
                                                         p_limite integer default 500)
returns table (id uuid, storage_path text)
language sql stable security definer set search_path = '' as $$
  select f.id, f.storage_path
    from public.foto_comida f
    left join public.registro_comida r on r.id = f.registro_id
   where (f.registro_id is null or r.borrado_en is not null)
     and coalesce(r.borrado_en, f.creado_en) < now() - p_gracia
   order by coalesce(r.borrado_en, f.creado_en)
   limit p_limite;
$$;
