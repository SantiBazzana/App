-- C-53: favoritos, comidas guardadas, copiar una comida o un día, comidas sin ítems e historial
-- (specs favoritos-y-comidas-guardadas, diario-de-comidas e historial-nutricional; design D1 a D5,
-- D7). Las RPC son security invoker: decide la RLS de C-20 (solo el titular, en su cadena, con el
-- consentimiento `registro_nutricional` vigente) y además filtran por auth.uid().

-- -----------------------------------------------------------------------------
-- 1. Favoritos (D1)
-- -----------------------------------------------------------------------------
create table public.favorito_nutricion (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references public.perfil (id),
  gimnasio_id uuid not null references public.gimnasio (id),
  alimento_id uuid references public.alimento (id) on delete cascade,
  receta_id uuid references public.receta (id) on delete cascade,
  creado_en timestamptz not null default now(),
  constraint favorito_nutricion_uno check (num_nonnulls(alimento_id, receta_id) = 1)
);
create unique index favorito_nutricion_alimento_uq on public.favorito_nutricion (usuario_id, gimnasio_id, alimento_id)
  where alimento_id is not null;
create unique index favorito_nutricion_receta_uq on public.favorito_nutricion (usuario_id, gimnasio_id, receta_id)
  where receta_id is not null;
create index favorito_nutricion_gimnasio_idx on public.favorito_nutricion (gimnasio_id);
create index favorito_nutricion_alimento_idx on public.favorito_nutricion (alimento_id) where alimento_id is not null;
create index favorito_nutricion_receta_idx on public.favorito_nutricion (receta_id) where receta_id is not null;

-- Solo un alimento global o propio, o una receta propia, no dados de baja.
create function privado.validar_favorito_nutricion() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  if new.alimento_id is not null then
    perform privado.exigir(privado.alimento_permitido(new.alimento_id, new.usuario_id, new.gimnasio_id), 'ALIMENTO_NO_PERMITIDO');
  elsif new.receta_id is not null then
    perform privado.exigir(privado.receta_permitida(new.receta_id, new.usuario_id, new.gimnasio_id), 'RECETA_NO_PERMITIDA');
  end if;
  return new;
end;
$$;
create trigger favorito_nutricion_validar before insert on public.favorito_nutricion
  for each row execute function privado.validar_favorito_nutricion();
revoke all on function privado.validar_favorito_nutricion() from public, anon, authenticated;

alter table public.favorito_nutricion enable row level security;
alter table public.favorito_nutricion force row level security;
revoke all on public.favorito_nutricion from anon, authenticated;

create policy favorito_nutricion_select on public.favorito_nutricion for select to authenticated
  using (privado.puede_ver_nutricion(usuario_id, gimnasio_id));
create policy favorito_nutricion_insert on public.favorito_nutricion for insert to authenticated
  with check (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));
create policy favorito_nutricion_delete on public.favorito_nutricion for delete to authenticated
  using (privado.puede_escribir_nutricion(usuario_id, gimnasio_id));

grant select, delete on public.favorito_nutricion to authenticated;
grant insert (id, usuario_id, gimnasio_id, alimento_id, receta_id) on public.favorito_nutricion to authenticated;

-- Favoritos del socio sin los dados de baja, por nombre. Alimento: valores por 100 g y porciones;
-- receta: valores por porción.
create function public.favoritos_nutricion(p_gimnasio uuid)
returns table (
  tipo text, id uuid, nombre text,
  kcal_100g numeric, proteinas_100g numeric, carbohidratos_100g numeric, grasas_100g numeric, porciones jsonb,
  gramos_porcion numeric, kcal_porcion numeric, proteinas_porcion_g numeric, carbohidratos_porcion_g numeric,
  grasas_porcion_g numeric
)
language sql stable security invoker set search_path = '' as $$
  select 'alimento', a.id, a.nombre, a.kcal_100g, a.proteinas_100g, a.carbohidratos_100g, a.grasas_100g,
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'nombre', x.nombre, 'gramos', x.gramos) order by x.gramos)
                     from public.porcion_alimento x where x.alimento_id = a.id), '[]'),
         null::numeric, null::numeric, null::numeric, null::numeric, null::numeric
    from public.favorito_nutricion f
    join public.alimento a on a.id = f.alimento_id and a.borrado_en is null
   where f.usuario_id = (select auth.uid()) and f.gimnasio_id = p_gimnasio
  union all
  select 'receta', r.id, r.nombre, null, null, null, null, null,
         r.gramos_porcion, r.kcal_porcion, r.proteinas_porcion_g, r.carbohidratos_porcion_g, r.grasas_porcion_g
    from public.favorito_nutricion f
    join public.receta r on r.id = f.receta_id and r.borrado_en is null
   where f.usuario_id = (select auth.uid()) and f.gimnasio_id = p_gimnasio
   order by 3;
$$;

-- -----------------------------------------------------------------------------
-- 2. Comidas guardadas: también ítems de carga rápida (D2)
-- -----------------------------------------------------------------------------
create function privado.numero_entre(p_valor jsonb, p_minimo numeric, p_maximo numeric) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_valor) = 'number' and (p_valor #>> '{}')::numeric between p_minimo and p_maximo;
$$;

create or replace function privado.validar_comida_guardada() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_item jsonb;
  v_claves text[];
begin
  perform privado.exigir(
    jsonb_typeof(new.items) = 'array' and jsonb_array_length(new.items) between 1 and 50, 'DATOS_INVALIDOS');
  for v_item in select value from jsonb_array_elements(new.items) loop
    perform privado.exigir(jsonb_typeof(v_item) = 'object', 'DATOS_INVALIDOS');
    v_claves := array(select k from jsonb_object_keys(v_item) as k order by k);
    if v_claves = array['alimentoId', 'gramos'] then
      perform privado.exigir(privado.es_uuid(v_item -> 'alimentoId') and privado.numero_en_rango(v_item -> 'gramos', 5000),
                             'DATOS_INVALIDOS');
    elsif v_claves = array['alimentoId', 'cantidadPorciones', 'porcionId'] then
      perform privado.exigir(privado.es_uuid(v_item -> 'alimentoId') and privado.es_uuid(v_item -> 'porcionId')
                             and privado.numero_en_rango(v_item -> 'cantidadPorciones', 100), 'DATOS_INVALIDOS');
      perform privado.exigir(exists (select 1 from public.porcion_alimento p
                                      where p.id = (v_item ->> 'porcionId')::uuid
                                        and p.alimento_id = (v_item ->> 'alimentoId')::uuid),
                             'PORCION_NO_PERMITIDA');
    elsif v_claves = array['cantidadPorciones', 'recetaId'] then
      perform privado.exigir(privado.es_uuid(v_item -> 'recetaId')
                             and privado.numero_en_rango(v_item -> 'cantidadPorciones', 100), 'DATOS_INVALIDOS');
      perform privado.exigir(privado.receta_permitida((v_item ->> 'recetaId')::uuid, new.usuario_id, new.gimnasio_id),
                             'RECETA_NO_PERMITIDA');
      continue;
    elsif v_claves = array['carbohidratos', 'grasas', 'kcal', 'nombre', 'proteinas'] then
      -- Carga rápida (C-53): los mismos límites que un ítem del diario.
      perform privado.exigir(jsonb_typeof(v_item -> 'nombre') = 'string'
                             and (v_item ->> 'nombre') = btrim(v_item ->> 'nombre')
                             and length(v_item ->> 'nombre') between 1 and 120
                             and privado.numero_entre(v_item -> 'kcal', 0, 20000)
                             and privado.numero_entre(v_item -> 'proteinas', 0, 2000)
                             and privado.numero_entre(v_item -> 'carbohidratos', 0, 2000)
                             and privado.numero_entre(v_item -> 'grasas', 0, 2000), 'DATOS_INVALIDOS');
      continue;
    else
      perform privado.exigir(false, 'DATOS_INVALIDOS');
    end if;
    perform privado.exigir(privado.alimento_permitido((v_item ->> 'alimentoId')::uuid, new.usuario_id, new.gimnasio_id),
                           'ALIMENTO_NO_PERMITIDO');
  end loop;
  return new;
end;
$$;

-- Ítems de una comida del socio, en el formato de los ítems de una comida guardada.
-- Los ítems sin alimento ni receta (carga rápida o IA) van con sus valores.
create function privado.items_de_comida(p_gimnasio uuid, p_fecha date, p_momento public.momento_comida)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_agg(
           case
             when i.receta_id is not null then
               jsonb_build_object('recetaId', i.receta_id, 'cantidadPorciones', i.cantidad_porciones)
             when i.alimento_id is not null and i.porcion_id is not null then
               jsonb_build_object('alimentoId', i.alimento_id, 'porcionId', i.porcion_id, 'cantidadPorciones', i.cantidad_porciones)
             when i.alimento_id is not null then
               jsonb_build_object('alimentoId', i.alimento_id, 'gramos', i.gramos)
             else
               jsonb_build_object('nombre', i.nombre, 'kcal', i.kcal, 'proteinas', i.proteinas_g,
                                  'carbohidratos', i.carbohidratos_g, 'grasas', i.grasas_g)
           end
           order by i.creado_en, i.id)
    from public.item_registro_comida i
    join public.registro_comida r on r.id = i.registro_id
   where r.usuario_id = (select auth.uid()) and r.gimnasio_id = p_gimnasio
     and r.fecha_local = p_fecha and r.momento = p_momento and r.borrado_en is null;
$$;

-- Agrega ítems (en el formato de una comida guardada) a la comida de un momento, con origen
-- `copia`. Los de alimento o receta se recalculan con los valores actuales (RN-NU-06); los que ya
-- no están disponibles se omiten y se devuelven por nombre. La comida del momento se crea recién
-- con el primer ítem, con el mismo lock que agregar_a_comida.
create function privado.agregar_items_copiados(p_gimnasio uuid, p_fecha date, p_momento public.momento_comida, p_items jsonb)
returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_registro uuid;
  v_item jsonb;
  v_agregados integer := 0;
  v_omitidos text[] := '{}';
  v_disponible boolean;
begin
  for v_item in select value from jsonb_array_elements(p_items) loop
    if v_item ? 'alimentoId' then
      -- Lo mismo que privado.alimento_permitido, bajo la RLS del socio.
      v_disponible := exists (select 1 from public.alimento a
                               where a.id = (v_item ->> 'alimentoId')::uuid and a.borrado_en is null
                                 and (a.ambito = 'global' or (a.usuario_id = v_uid and a.gimnasio_id = p_gimnasio)))
        and (not v_item ? 'porcionId'
             or exists (select 1 from public.porcion_alimento p
                         where p.id = (v_item ->> 'porcionId')::uuid and p.alimento_id = (v_item ->> 'alimentoId')::uuid));
    elsif v_item ? 'recetaId' then
      v_disponible := exists (select 1 from public.receta r
                               where r.id = (v_item ->> 'recetaId')::uuid and r.borrado_en is null
                                 and r.usuario_id = v_uid and r.gimnasio_id = p_gimnasio);
    else
      v_disponible := true;
    end if;

    if not v_disponible then
      v_omitidos := v_omitidos || coalesce(
        (select a.nombre from public.alimento a where a.id = (v_item ->> 'alimentoId')::uuid),
        (select r.nombre from public.receta r where r.id = (v_item ->> 'recetaId')::uuid),
        '');
      continue;
    end if;

    if v_registro is null then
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
    end if;

    if v_item ? 'alimentoId' then
      insert into public.item_registro_comida (registro_id, alimento_id, porcion_id, cantidad_porciones, gramos, origen)
      values (v_registro, (v_item ->> 'alimentoId')::uuid, (v_item ->> 'porcionId')::uuid,
              (v_item ->> 'cantidadPorciones')::numeric, (v_item ->> 'gramos')::numeric, 'copia');
    elsif v_item ? 'recetaId' then
      insert into public.item_registro_comida (registro_id, receta_id, cantidad_porciones, origen)
      values (v_registro, (v_item ->> 'recetaId')::uuid, (v_item ->> 'cantidadPorciones')::numeric, 'copia');
    else
      insert into public.item_registro_comida (registro_id, origen, nombre, kcal, proteinas_g, carbohidratos_g, grasas_g)
      values (v_registro, 'copia', v_item ->> 'nombre', (v_item ->> 'kcal')::numeric,
              coalesce((v_item ->> 'proteinas')::numeric, 0), coalesce((v_item ->> 'carbohidratos')::numeric, 0),
              coalesce((v_item ->> 'grasas')::numeric, 0));
    end if;
    v_agregados := v_agregados + 1;
  end loop;

  return jsonb_build_object('agregados', v_agregados, 'omitidos', to_jsonb(v_omitidos));
end;
$$;

-- Guarda con un nombre los ítems de un momento del diario.
create function public.guardar_comida(p_gimnasio uuid, p_fecha date, p_momento public.momento_comida, p_nombre text)
returns public.comida_guardada
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_items jsonb := privado.items_de_comida(p_gimnasio, p_fecha, p_momento);
  v_fila public.comida_guardada;
begin
  perform privado.exigir(v_items is not null, 'DATOS_INVALIDOS');
  insert into public.comida_guardada (gimnasio_id, nombre, items)
  values (p_gimnasio, btrim(p_nombre), v_items)
  returning * into v_fila;
  return v_fila;
end;
$$;

-- Comidas guardadas del socio, con la cantidad de ítems, sus nombres y las kcal con los valores
-- actuales de lo que sigue disponible.
create function public.comidas_guardadas(p_gimnasio uuid)
returns table (id uuid, nombre text, items integer, kcal numeric, nombres text[])
language sql stable security invoker set search_path = '' as $$
  select c.id, c.nombre, jsonb_array_length(c.items),
         round(coalesce(sum(
           case
             when x ? 'recetaId' then r.kcal_porcion * (x ->> 'cantidadPorciones')::numeric
             when x ? 'porcionId' then a.kcal_100g * p.gramos * (x ->> 'cantidadPorciones')::numeric / 100
             when x ? 'alimentoId' then a.kcal_100g * (x ->> 'gramos')::numeric / 100
             else (x ->> 'kcal')::numeric
           end), 0)),
         array_agg(coalesce(a.nombre, r.nombre, x ->> 'nombre') order by o)
    from public.comida_guardada c
    cross join lateral jsonb_array_elements(c.items) with ordinality as e(x, o)
    left join public.alimento a on a.id = (x ->> 'alimentoId')::uuid and a.borrado_en is null
    left join public.porcion_alimento p on p.id = (x ->> 'porcionId')::uuid
    left join public.receta r on r.id = (x ->> 'recetaId')::uuid and r.borrado_en is null
   where c.usuario_id = (select auth.uid()) and c.gimnasio_id = p_gimnasio
   group by c.id
   order by c.nombre;
$$;

-- Carga una comida guardada en una fecha y momento: {agregados, omitidos: [nombre]}.
create function public.cargar_comida_guardada(p_gimnasio uuid, p_comida uuid, p_fecha date, p_momento public.momento_comida)
returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_items jsonb;
begin
  select c.items into v_items from public.comida_guardada c
   where c.id = p_comida and c.usuario_id = (select auth.uid()) and c.gimnasio_id = p_gimnasio;
  perform privado.exigir(v_items is not null, 'DATOS_INVALIDOS');
  return privado.agregar_items_copiados(p_gimnasio, p_fecha, p_momento, v_items);
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Copiar una comida o un día (D3)
-- -----------------------------------------------------------------------------
create function public.copiar_comida(p_gimnasio uuid, p_desde_fecha date, p_desde_momento public.momento_comida,
                                     p_hasta_fecha date, p_hasta_momento public.momento_comida)
returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_items jsonb := privado.items_de_comida(p_gimnasio, p_desde_fecha, p_desde_momento);
begin
  perform privado.exigir(v_items is not null, 'DATOS_INVALIDOS');
  return privado.agregar_items_copiados(p_gimnasio, p_hasta_fecha, p_hasta_momento, v_items);
end;
$$;

-- Cada momento con ítems va al mismo momento de la fecha de destino.
create function public.copiar_dia(p_gimnasio uuid, p_desde date, p_hasta date)
returns jsonb
language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_momento public.momento_comida;
  v_items jsonb;
  v_parcial jsonb;
  v_agregados integer := 0;
  v_omitidos jsonb := '[]';
  v_hubo boolean := false;
begin
  foreach v_momento in array enum_range(null::public.momento_comida) loop
    v_items := privado.items_de_comida(p_gimnasio, p_desde, v_momento);
    continue when v_items is null;
    v_hubo := true;
    v_parcial := privado.agregar_items_copiados(p_gimnasio, p_hasta, v_momento, v_items);
    v_agregados := v_agregados + (v_parcial ->> 'agregados')::integer;
    v_omitidos := v_omitidos || (v_parcial -> 'omitidos');
  end loop;
  perform privado.exigir(v_hubo, 'DATOS_INVALIDOS');
  return jsonb_build_object('agregados', v_agregados, 'omitidos', v_omitidos);
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Comidas sin ítems (D4): la que se queda sin ítems queda borrada
-- -----------------------------------------------------------------------------
create function privado.borrar_comida_vacia() returns trigger
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.registro_comida r set borrado_en = now()
   where r.id = old.registro_id and r.borrado_en is null
     and not exists (select 1 from public.item_registro_comida i where i.registro_id = r.id);
  return null;
end;
$$;
create trigger item_registro_comida_borrar_comida_vacia
  after delete or update of registro_id on public.item_registro_comida
  for each row execute function privado.borrar_comida_vacia();
revoke all on function privado.borrar_comida_vacia() from public, anon, authenticated;

-- Las que ya quedaron vacías (C-23 dejaba la comida al borrar su último ítem).
update public.registro_comida r set borrado_en = now()
 where r.borrado_en is null
   and not exists (select 1 from public.item_registro_comida i where i.registro_id = r.id);

-- -----------------------------------------------------------------------------
-- 5. Historial (D5): totales por día con ítems, hasta 62 días
-- -----------------------------------------------------------------------------
create function public.dias_nutricion(p_gimnasio uuid, p_desde date, p_hasta date)
returns table (fecha_local date, kcal numeric, proteinas_g numeric, carbohidratos_g numeric, grasas_g numeric)
language plpgsql stable security invoker set search_path = '' as $$
begin
  perform privado.exigir(p_desde is not null and p_hasta is not null and p_hasta >= p_desde and p_hasta - p_desde <= 62,
                         'DATOS_INVALIDOS');
  return query
    select r.fecha_local, sum(i.kcal), sum(i.proteinas_g), sum(i.carbohidratos_g), sum(i.grasas_g)
      from public.registro_comida r
      join public.item_registro_comida i on i.registro_id = r.id
     where r.usuario_id = (select auth.uid()) and r.gimnasio_id = p_gimnasio
       and r.fecha_local between p_desde and p_hasta and r.borrado_en is null
     group by r.fecha_local
     order by r.fecha_local;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Permisos de las funciones
-- -----------------------------------------------------------------------------
revoke all on function
  public.favoritos_nutricion(uuid),
  public.guardar_comida(uuid, date, public.momento_comida, text),
  public.comidas_guardadas(uuid),
  public.cargar_comida_guardada(uuid, uuid, date, public.momento_comida),
  public.copiar_comida(uuid, date, public.momento_comida, date, public.momento_comida),
  public.copiar_dia(uuid, date, date),
  public.dias_nutricion(uuid, date, date),
  privado.items_de_comida(uuid, date, public.momento_comida),
  privado.agregar_items_copiados(uuid, date, public.momento_comida, jsonb),
  privado.numero_entre(jsonb, numeric, numeric)
from public, anon;
grant execute on function
  public.favoritos_nutricion(uuid),
  public.guardar_comida(uuid, date, public.momento_comida, text),
  public.comidas_guardadas(uuid),
  public.cargar_comida_guardada(uuid, uuid, date, public.momento_comida),
  public.copiar_comida(uuid, date, public.momento_comida, date, public.momento_comida),
  public.copiar_dia(uuid, date, date),
  public.dias_nutricion(uuid, date, date),
  privado.items_de_comida(uuid, date, public.momento_comida),
  privado.agregar_items_copiados(uuid, date, public.momento_comida, jsonb)
to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Datos del titular (C-25, D7): exportar y borrar suman los favoritos
-- -----------------------------------------------------------------------------
create or replace function public.exportar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_tablas constant text[][] := array[
    ['perfil_cadena', 'select * from public.perfil_cadena where usuario_id = $1 and gimnasio_id = $2'],
    ['membresias', 'select * from public.membresia where usuario_id = $1 and gimnasio_id = $2 order by alta_en'],
    ['consentimientos', 'select * from public.consentimiento where usuario_id = $1 and gimnasio_id = $2 order by otorgado_en'],
    ['entrenamientos', 'select * from public.entrenamiento where usuario_id = $1 and gimnasio_id = $2 order by inicio'],
    ['ejercicios_de_entrenamiento',
     'select ee.* from public.ejercicio_de_entrenamiento ee join public.entrenamiento e on e.id = ee.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by e.inicio, ee.orden'],
    ['series',
     'select s.* from public.serie_registrada s join public.ejercicio_de_entrenamiento ee on ee.id = s.ejercicio_entrenamiento_id
       join public.entrenamiento e on e.id = ee.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by e.inicio, ee.orden, s.numero'],
    ['comentarios',
     'select c.* from public.comentario c join public.entrenamiento e on e.id = c.entrenamiento_id
       where e.usuario_id = $1 and e.gimnasio_id = $2 order by c.creado_en'],
    ['records', 'select * from public.record_personal where usuario_id = $1 and gimnasio_id = $2 order by logrado_en'],
    ['rutinas', 'select * from public.rutina where usuario_id = $1 and gimnasio_id = $2 order by creado_en'],
    ['ejercicios_de_rutina',
     'select er.* from public.ejercicio_de_rutina er join public.rutina r on r.id = er.rutina_id
       where r.usuario_id = $1 and r.gimnasio_id = $2'],
    ['carpetas_rutina', 'select * from public.carpeta_rutina where usuario_id = $1 and gimnasio_id = $2'],
    ['ejercicios', 'select * from public.ejercicio where usuario_id = $1 and gimnasio_id = $2'],
    ['asignaciones_rutina', 'select * from public.asignacion_rutina where socio_id = $1 and gimnasio_id = $2'],
    ['metas_nutricionales', 'select * from public.meta_nutricional where usuario_id = $1 and gimnasio_id = $2 order by vigente_desde'],
    ['comidas', 'select * from public.registro_comida where usuario_id = $1 and gimnasio_id = $2 order by fecha_local, momento'],
    ['items_comida',
     'select i.* from public.item_registro_comida i join public.registro_comida r on r.id = i.registro_id
       where r.usuario_id = $1 and r.gimnasio_id = $2 order by r.fecha_local, r.momento, i.creado_en'],
    ['registros_agua', 'select * from public.registro_agua where usuario_id = $1 and gimnasio_id = $2 order by fecha_local'],
    ['alimentos', 'select * from public.alimento where usuario_id = $1 and gimnasio_id = $2'],
    ['porciones_alimento',
     'select p.* from public.porcion_alimento p join public.alimento a on a.id = p.alimento_id
       where a.usuario_id = $1 and a.gimnasio_id = $2'],
    ['recetas', 'select * from public.receta where usuario_id = $1 and gimnasio_id = $2'],
    ['ingredientes_receta',
     'select ir.* from public.ingrediente_receta ir join public.receta r on r.id = ir.receta_id
       where r.usuario_id = $1 and r.gimnasio_id = $2'],
    ['comidas_guardadas', 'select * from public.comida_guardada where usuario_id = $1 and gimnasio_id = $2'],
    ['favoritos_nutricion', 'select * from public.favorito_nutricion where usuario_id = $1 and gimnasio_id = $2']
  ];
  v_resultado jsonb;
begin
  v_resultado := jsonb_build_object(
    'version', 1,
    'exportado_en', now(),
    'cadena', (select jsonb_build_object('id', g.id, 'nombre', g.nombre) from public.gimnasio g where g.id = p_gimnasio));
  for i in 1 .. array_length(v_tablas, 1) loop
    v_resultado := v_resultado || jsonb_build_object(v_tablas[i][1], privado.filas_json(v_tablas[i][2], p_usuario, p_gimnasio));
  end loop;
  return v_resultado;
end;
$$;

create or replace function public.borrar_datos_titular(p_usuario uuid, p_gimnasio uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform privado.exigir(not (public.resumen_borrado_titular(p_usuario, p_gimnasio) ->> 'personal')::boolean,
                         'ROL_DE_PERSONAL');
  perform set_config('app.borrando_titular', 'on', true);

  -- Nutrición (los ítems se van con su comida).
  delete from public.registro_comida where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.registro_agua where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.meta_nutricional where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.comida_guardada where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.favorito_nutricion where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Recetas antes que alimentos (los ingredientes apuntan a los alimentos). Nadie más puede usarlos.
  delete from public.receta where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.alimento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Entrenamiento (ejercicios, series, récords y comentarios se van con el entrenamiento).
  delete from public.record_personal where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.entrenamiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.asignacion_rutina where socio_id = p_usuario and gimnasio_id = p_gimnasio;
  -- Una rutina ajena copiada de una suya queda, sin el vínculo al original.
  update public.rutina set origen_rutina_id = null
   where origen_rutina_id in (select id from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio)
     and usuario_id is distinct from p_usuario;
  delete from public.rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.carpeta_rutina where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.ejercicio where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  -- Identidad en la cadena (las sedes se van con la membresía).
  delete from public.consentimiento where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.perfil_cadena where usuario_id = p_usuario and gimnasio_id = p_gimnasio;
  delete from public.membresia where usuario_id = p_usuario and gimnasio_id = p_gimnasio;

  perform set_config('app.borrando_titular', 'off', true);
end;
$$;
