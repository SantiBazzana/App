-- =============================================================================
-- C-24 alimentos-recetas-personalizados (MEDIO, plan aprobado por el usuario el 2026-12-07)
--   D1  guardar_alimento_personal: alta o edición del alimento propio con su porción de referencia.
--   D2  guardar_receta: alta o edición de la receta con todos sus ingredientes.
--   D3  recetas al día: editar las kcal o los macros de un alimento recalcula sus recetas.
--   D4  buscar_recetas y agregar_a_comida con { recetaId, cantidadPorciones }.
-- Las RPC son security invoker: deciden la RLS y los triggers de C-20 (solo el titular, en su
-- cadena, con el consentimiento `registro_nutricional` vigente).
-- Diseño: openspec/changes/c-24-alimentos-recetas-personalizados/design.md
-- =============================================================================

-- -----------------------------------------------------------------------------
-- D1: alimento propio
-- -----------------------------------------------------------------------------
-- p_alimento: { id?, nombre, marca?, kcal100g, proteinas100g, carbohidratos100g, grasas100g,
--               fibra100g?, azucares100g?, sodioMg100g?, porcion: { nombre, gramos } }
-- La app ya convirtió la porción a 100 g (`valoresPor100g` de @app/shared); la base valida los rangos.
create function public.guardar_alimento_personal(p_gimnasio uuid, p_alimento jsonb)
returns uuid
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_nombre text := nullif(btrim(p_alimento ->> 'nombre'), '');
  v_porcion_nombre text := nullif(btrim(p_alimento #>> '{porcion,nombre}'), '');
  v_porcion uuid;
begin
  perform privado.exigir(
    jsonb_typeof(p_alimento) = 'object' and v_nombre is not null and v_porcion_nombre is not null
    and jsonb_typeof(p_alimento #> '{porcion,gramos}') = 'number'
    and jsonb_typeof(p_alimento -> 'kcal100g') = 'number' and jsonb_typeof(p_alimento -> 'proteinas100g') = 'number'
    and jsonb_typeof(p_alimento -> 'carbohidratos100g') = 'number' and jsonb_typeof(p_alimento -> 'grasas100g') = 'number'
    and (p_alimento ->> 'id' is null or privado.es_uuid(p_alimento -> 'id')),
    'DATOS_INVALIDOS');

  begin
    if p_alimento ->> 'id' is null then
      insert into public.alimento (ambito, usuario_id, gimnasio_id, fuente, nombre, marca, kcal_100g, proteinas_100g,
                                   carbohidratos_100g, grasas_100g, fibra_100g, azucares_100g, sodio_mg_100g)
      values ('personal', auth.uid(), p_gimnasio, 'usuario', v_nombre, nullif(btrim(p_alimento ->> 'marca'), ''),
              (p_alimento ->> 'kcal100g')::numeric, (p_alimento ->> 'proteinas100g')::numeric,
              (p_alimento ->> 'carbohidratos100g')::numeric, (p_alimento ->> 'grasas100g')::numeric,
              (p_alimento ->> 'fibra100g')::numeric, (p_alimento ->> 'azucares100g')::numeric,
              (p_alimento ->> 'sodioMg100g')::numeric)
      returning id into v_id;
    else
      update public.alimento a
         set nombre = v_nombre, marca = nullif(btrim(p_alimento ->> 'marca'), ''),
             kcal_100g = (p_alimento ->> 'kcal100g')::numeric, proteinas_100g = (p_alimento ->> 'proteinas100g')::numeric,
             carbohidratos_100g = (p_alimento ->> 'carbohidratos100g')::numeric,
             grasas_100g = (p_alimento ->> 'grasas100g')::numeric, fibra_100g = (p_alimento ->> 'fibra100g')::numeric,
             azucares_100g = (p_alimento ->> 'azucares100g')::numeric,
             sodio_mg_100g = (p_alimento ->> 'sodioMg100g')::numeric
       where a.id = (p_alimento ->> 'id')::uuid and a.ambito = 'personal' and a.usuario_id = auth.uid()
         and a.gimnasio_id = p_gimnasio and a.borrado_en is null
      returning a.id into v_id;
      perform privado.exigir(v_id is not null, 'ALIMENTO_NO_PERMITIDO');
    end if;

    -- Una porción de referencia por alimento propio: se edita en el lugar, porque los ítems del
    -- diario pueden apuntarla (su snapshot no cambia).
    select p.id into v_porcion from public.porcion_alimento p
     where p.alimento_id = v_id order by p.creado_en, p.id limit 1;
    if v_porcion is null then
      insert into public.porcion_alimento (alimento_id, nombre, gramos)
      values (v_id, v_porcion_nombre, (p_alimento #>> '{porcion,gramos}')::numeric);
    else
      update public.porcion_alimento
         set nombre = v_porcion_nombre, gramos = (p_alimento #>> '{porcion,gramos}')::numeric
       where id = v_porcion;
    end if;
  exception
    when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
      raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- D2: receta con sus ingredientes
-- -----------------------------------------------------------------------------
-- p_receta: { id?, nombre, porciones, ingredientes: [{ alimentoId, gramos }] } (1 a 50 ingredientes)
-- Editar reemplaza los ingredientes. Los que ya estaban (mismo alimento) se actualizan en el lugar:
-- así un alimento dado de baja puede quedar, pero no se puede sumar uno nuevo dado de baja.
create function public.guardar_receta(p_gimnasio uuid, p_receta jsonb)
returns public.receta
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_nombre text := nullif(btrim(p_receta ->> 'nombre'), '');
  v_ingrediente jsonb;
  v_existente uuid;
  v_usados uuid[] := '{}';
  v_receta public.receta;
begin
  perform privado.exigir(
    jsonb_typeof(p_receta) = 'object' and v_nombre is not null
    and jsonb_typeof(p_receta -> 'porciones') = 'number'
    and (p_receta ->> 'porciones')::numeric = trunc((p_receta ->> 'porciones')::numeric)
    and jsonb_typeof(p_receta -> 'ingredientes') = 'array'
    and jsonb_array_length(p_receta -> 'ingredientes') between 1 and 50
    and (p_receta ->> 'id' is null or privado.es_uuid(p_receta -> 'id')),
    'DATOS_INVALIDOS');
  perform privado.exigir(
    (select bool_and(jsonb_typeof(i) = 'object' and privado.es_uuid(i -> 'alimentoId')
                     and privado.numero_en_rango(i -> 'gramos', 10000))
       from jsonb_array_elements(p_receta -> 'ingredientes') i),
    'DATOS_INVALIDOS');

  begin
    if p_receta ->> 'id' is null then
      insert into public.receta (usuario_id, gimnasio_id, nombre, porciones)
      values (auth.uid(), p_gimnasio, v_nombre, (p_receta ->> 'porciones')::smallint)
      returning id into v_id;
    else
      update public.receta r set nombre = v_nombre, porciones = (p_receta ->> 'porciones')::smallint
       where r.id = (p_receta ->> 'id')::uuid and r.usuario_id = auth.uid() and r.gimnasio_id = p_gimnasio
         and r.borrado_en is null
      returning r.id into v_id;
      perform privado.exigir(v_id is not null, 'RECETA_NO_PERMITIDA');
    end if;

    for v_ingrediente in select i from jsonb_array_elements(p_receta -> 'ingredientes') i loop
      select x.id into v_existente from public.ingrediente_receta x
       where x.receta_id = v_id and x.alimento_id = (v_ingrediente ->> 'alimentoId')::uuid
         and x.id <> all (v_usados)
       order by x.creado_en, x.id limit 1;
      if v_existente is null then
        insert into public.ingrediente_receta (receta_id, alimento_id, gramos)
        values (v_id, (v_ingrediente ->> 'alimentoId')::uuid, (v_ingrediente ->> 'gramos')::numeric)
        returning id into v_existente;
      else
        update public.ingrediente_receta set gramos = (v_ingrediente ->> 'gramos')::numeric where id = v_existente;
      end if;
      v_usados := v_usados || v_existente;
    end loop;
    delete from public.ingrediente_receta x where x.receta_id = v_id and x.id <> all (v_usados);
  exception
    when check_violation or not_null_violation or invalid_text_representation or numeric_value_out_of_range then
      raise exception 'DATOS_INVALIDOS' using errcode = 'P0001';
  end;

  select * into v_receta from public.receta r where r.id = v_id;
  return v_receta;
end;
$$;

-- -----------------------------------------------------------------------------
-- D3: recetas al día con sus alimentos
-- -----------------------------------------------------------------------------
-- security definer: un alimento global lo corrige el superadmin o la importación (C-21), que no
-- pueden escribir las recetas de los socios. Tocar la receta dispara receta_totales (C-20); los
-- ítems del diario conservan su snapshot (RN-NU-06).
create function privado.recalcular_recetas_por_alimento() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.receta r set porciones = r.porciones
   where r.borrado_en is null
     and r.id in (select i.receta_id from public.ingrediente_receta i where i.alimento_id = new.id);
  return null;
end;
$$;

create trigger alimento_recalcular_recetas
  after update of kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g on public.alimento
  for each row
  when ((old.kcal_100g, old.proteinas_100g, old.carbohidratos_100g, old.grasas_100g)
        is distinct from (new.kcal_100g, new.proteinas_100g, new.carbohidratos_100g, new.grasas_100g))
  execute function privado.recalcular_recetas_por_alimento();

revoke all on function privado.recalcular_recetas_por_alimento() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- D4: búsqueda de recetas del socio
-- -----------------------------------------------------------------------------
-- Sin texto: todas por nombre. Con texto: contiene todas las palabras, o se parece (≥ 0,3).
create function public.buscar_recetas(p_gimnasio uuid, p_texto text, p_limite integer default 20)
returns table (
  id uuid, nombre text, porciones smallint, gramos_porcion numeric, kcal_porcion numeric,
  proteinas_porcion_g numeric, carbohidratos_porcion_g numeric, grasas_porcion_g numeric, ingredientes integer
)
language sql stable security invoker set search_path = '' as $$
  with q as (select privado.normalizar(left(coalesce(p_texto, ''), 60)) as texto),
  candidatas as (
    select r.*, privado.normalizar(r.nombre) as n
      from public.receta r
     where r.usuario_id = (select auth.uid()) and r.gimnasio_id = p_gimnasio and r.borrado_en is null
  )
  select c.id, c.nombre, c.porciones, c.gramos_porcion, c.kcal_porcion, c.proteinas_porcion_g,
         c.carbohidratos_porcion_g, c.grasas_porcion_g,
         (select count(*)::integer from public.ingrediente_receta i where i.receta_id = c.id)
    from candidatas c, q
   where q.texto = ''
      or not exists (select 1 from regexp_split_to_table(q.texto, ' ') w where strpos(c.n, w) = 0)
      or extensions.similarity(c.n, q.texto) >= 0.3
   order by (q.texto <> '' and c.n like q.texto || '%') desc,
            case when q.texto = '' then 0 else extensions.similarity(c.n, q.texto) end desc,
            c.nombre
   limit least(greatest(coalesce(p_limite, 20), 1), 50);
$$;

-- -----------------------------------------------------------------------------
-- D4: agregar a una comida acepta también una receta propia
-- -----------------------------------------------------------------------------
-- p_item: { alimentoId, porcionId?, cantidadPorciones? } | { alimentoId, gramos }
--       | { recetaId, cantidadPorciones }
--       | { nombre, kcal, proteinas?, carbohidratos?, grasas? } (carga rápida)
create or replace function public.agregar_a_comida(p_gimnasio uuid, p_fecha date, p_momento public.momento_comida, p_item jsonb)
returns public.item_registro_comida
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_registro uuid;
  v_item public.item_registro_comida;
begin
  if p_item is null or jsonb_typeof(p_item) <> 'object'
     or (p_item ->> 'alimentoId' is null and p_item ->> 'recetaId' is null
         and (nullif(btrim(p_item ->> 'nombre'), '') is null or p_item ->> 'kcal' is null)) then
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
  elsif p_item ->> 'recetaId' is not null then
    insert into public.item_registro_comida (registro_id, receta_id, cantidad_porciones, origen)
    values (v_registro, (p_item ->> 'recetaId')::uuid, (p_item ->> 'cantidadPorciones')::numeric, 'manual')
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

revoke all on function
  public.guardar_alimento_personal(uuid, jsonb),
  public.guardar_receta(uuid, jsonb),
  public.buscar_recetas(uuid, text, integer)
from public, anon;
grant execute on function
  public.guardar_alimento_personal(uuid, jsonb),
  public.guardar_receta(uuid, jsonb),
  public.buscar_recetas(uuid, text, integer)
to authenticated;

-- Validadores puros de C-20 que ahora usan RPC security invoker.
grant execute on function privado.es_uuid(jsonb), privado.numero_en_rango(jsonb, numeric) to authenticated;
