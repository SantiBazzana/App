-- =============================================================================
-- C-23 mobile-nutricion-diario-registro (MEDIO, plan aprobado por el usuario el 2026-12-07)
--   D1  agregar_a_comida: crea la comida del día y momento si no existe y le agrega el ítem.
--   D2  buscar_alimentos: globales y personales propios, sin acentos, por nombre o sinónimo.
--   D3  alimentos_recientes: los últimos alimentos usados, con la última cantidad.
-- Las tres son security invoker: deciden la RLS y el trigger de snapshot de C-20 (solo el
-- titular, en su cadena, con el consentimiento `registro_nutricional` vigente).
-- Diseño: openspec/changes/c-23-mobile-nutricion-diario-registro/design.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- D1: agregar a una comida del día
-- -----------------------------------------------------------------------------
-- p_item: { alimentoId, porcionId?, cantidadPorciones? } | { alimentoId, gramos }
--       | { nombre, kcal, proteinas?, carbohidratos?, grasas? } (carga rápida)
create function public.agregar_a_comida(p_gimnasio uuid, p_fecha date, p_momento public.momento_comida, p_item jsonb)
returns public.item_registro_comida
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_registro uuid;
  v_item public.item_registro_comida;
begin
  if p_item is null or jsonb_typeof(p_item) <> 'object'
     or (p_item ->> 'alimentoId' is null and (nullif(btrim(p_item ->> 'nombre'), '') is null or p_item ->> 'kcal' is null)) then
    raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end if;

  -- Dos toques rápidos o dos teléfonos no crean dos comidas iguales.
  perform pg_advisory_xact_lock(hashtextextended(concat_ws('|', v_uid, p_gimnasio, p_fecha, p_momento), 0));

  select r.id into v_registro from public.registro_comida r
   where r.usuario_id = v_uid and r.gimnasio_id = p_gimnasio and r.fecha_local = p_fecha
     and r.momento = p_momento and r.borrado_en is null
   order by r.creado_en
   limit 1;
  if v_registro is null then
    insert into public.registro_comida (usuario_id, gimnasio_id, fecha_local, momento)
    values (v_uid, p_gimnasio, p_fecha, p_momento)
    returning id into v_registro;
  end if;

  if p_item ->> 'alimentoId' is not null then
    -- Nombre y valores los completa el trigger de snapshot (RN-NU-06): lo que mande el teléfono no cuenta.
    insert into public.item_registro_comida (registro_id, alimento_id, porcion_id, cantidad_porciones, gramos, origen)
    values (v_registro, (p_item ->> 'alimentoId')::uuid, (p_item ->> 'porcionId')::uuid,
            (p_item ->> 'cantidadPorciones')::numeric, (p_item ->> 'gramos')::numeric, 'manual')
    returning * into v_item;
  else
    insert into public.item_registro_comida (registro_id, origen, nombre, kcal, proteinas_g, carbohidratos_g, grasas_g)
    values (v_registro, 'rapida', btrim(p_item ->> 'nombre'), (p_item ->> 'kcal')::numeric,
            coalesce((p_item ->> 'proteinas')::numeric, 0), coalesce((p_item ->> 'carbohidratos')::numeric, 0),
            coalesce((p_item ->> 'grasas')::numeric, 0))
    returning * into v_item;
  end if;
  return v_item;
end;
$$;

-- -----------------------------------------------------------------------------
-- D2: búsqueda de alimentos para el socio
-- -----------------------------------------------------------------------------
create function public.buscar_alimentos(p_gimnasio uuid, p_texto text, p_limite integer default 30)
returns table (
  id uuid, nombre text, marca text, categoria public.categoria_alimento, ambito public.ambito_alimento,
  fuente public.fuente_alimento, kcal_100g numeric, proteinas_100g numeric, carbohidratos_100g numeric,
  grasas_100g numeric, porciones jsonb
)
language sql stable security invoker set search_path = '' as $$
  with q as (select privado.normalizar(coalesce(p_texto, '')) as texto),
  candidatos as (
    select a.*, privado.normalizar(a.nombre) as n, privado.texto_sinonimos(a.sinonimos) as s
      from public.alimento a, q
     where length(q.texto) between 2 and 60
       and a.borrado_en is null
       and (a.ambito = 'global' or (a.usuario_id = (select auth.uid()) and a.gimnasio_id = p_gimnasio))
  )
  select c.id, c.nombre, c.marca, c.categoria, c.ambito, c.fuente, c.kcal_100g, c.proteinas_100g,
         c.carbohidratos_100g, c.grasas_100g,
         coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'gramos', p.gramos) order by p.gramos)
                     from public.porcion_alimento p where p.alimento_id = c.id), '[]')
    from candidatos c, q
   where c.n like '%' || q.texto || '%' or c.s like '%' || q.texto || '%'
      or extensions.similarity(c.n, q.texto) >= 0.3 or extensions.similarity(c.s, q.texto) >= 0.3
   order by (c.n like q.texto || '%') desc,
            greatest(extensions.similarity(c.n, q.texto), extensions.similarity(c.s, q.texto)) desc,
            length(c.nombre), c.nombre
   limit least(greatest(coalesce(p_limite, 30), 1), 50);
$$;

-- -----------------------------------------------------------------------------
-- D3: alimentos recientes del socio
-- -----------------------------------------------------------------------------
create function public.alimentos_recientes(p_gimnasio uuid, p_limite integer default 10)
returns table (
  orden integer, alimento_id uuid, nombre text, kcal_100g numeric, proteinas_100g numeric, carbohidratos_100g numeric,
  grasas_100g numeric, porcion_id uuid, porcion_nombre text, cantidad_porciones numeric(6, 2), gramos numeric, porciones jsonb
)
language sql stable security invoker set search_path = '' as $$
  with ultimos as (
    select distinct on (i.alimento_id)
           i.alimento_id, i.porcion_id, i.cantidad_porciones, i.gramos, r.fecha_local, i.creado_en, i.id
      from public.item_registro_comida i
      join public.registro_comida r on r.id = i.registro_id
     where r.usuario_id = (select auth.uid()) and r.gimnasio_id = p_gimnasio
       and r.borrado_en is null and i.alimento_id is not null
     order by i.alimento_id, r.fecha_local desc, i.creado_en desc, i.id desc
  ),
  ordenados as (
    select u.*, row_number() over (order by u.fecha_local desc, u.creado_en desc, u.id desc)::integer as orden
      from ultimos u
      join public.alimento a on a.id = u.alimento_id and a.borrado_en is null
  )
  select o.orden, a.id, a.nombre, a.kcal_100g, a.proteinas_100g, a.carbohidratos_100g, a.grasas_100g,
         o.porcion_id, p.nombre, o.cantidad_porciones, o.gramos,
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'gramos', x.gramos) order by x.gramos)
                     from public.porcion_alimento x where x.alimento_id = a.id), '[]')
    from ordenados o
    join public.alimento a on a.id = o.alimento_id
    left join public.porcion_alimento p on p.id = o.porcion_id
   where o.orden <= least(greatest(coalesce(p_limite, 10), 1), 30)
   order by o.orden;
$$;

revoke all on function
  public.agregar_a_comida(uuid, date, public.momento_comida, jsonb),
  public.buscar_alimentos(uuid, text, integer),
  public.alimentos_recientes(uuid, integer)
from public, anon;
grant execute on function
  public.agregar_a_comida(uuid, date, public.momento_comida, jsonb),
  public.buscar_alimentos(uuid, text, integer),
  public.alimentos_recientes(uuid, integer)
to authenticated;
